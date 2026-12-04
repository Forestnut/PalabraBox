-- Friends, part 2: shared streaks and gifts, plus the lock fixes Codex found in send_friend_request.

-- ------------------------------------------------------------------ send_friend_request: serialize
create or replace function public.send_friend_request(p_code text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := public.pb_require_account();
  v_other uuid;
  v_a uuid;
  v_b uuid;
begin
  select id into v_other from public.profiles where friend_code = upper(trim(p_code));
  if v_other is null then
    raise exception 'unknown_code' using errcode = 'P0002';
  end if;
  if v_other = v_user then
    raise exception 'that is you' using errcode = '22023';
  end if;
  v_a := least(v_user, v_other);
  v_b := greatest(v_user, v_other);
  -- one request per pair at a time (a reciprocal request is then seen as a yes), and one per person
  -- at a time so the cap below cannot be passed by two requests racing
  perform pg_advisory_xact_lock(hashtextextended(v_a::text || v_b::text, 1));
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 2));
  if (select count(*) from public.friendships where v_user in (a, b)) >= 100 then
    raise exception 'too_many' using errcode = 'P0001';
  end if;
  update public.friendships set status = 'accepted'
   where a = v_a and b = v_b and status = 'pending' and requester = v_other;
  if found then
    return;
  end if;
  begin
    insert into public.friendships (a, b, requester) values (v_a, v_b, v_user);
  exception when unique_violation then
    raise exception 'already_connected' using errcode = 'P0001';
  end;
end
$$;

-- ------------------------------------------------------------------ shared streak
-- consecutive days (from today, or yesterday if today is not done yet) on which BOTH did a lesson
create function public.pb_shared_streak(p_user uuid, p_other uuid)
returns integer
language plpgsql
stable
set search_path = public, pg_temp
as $$
declare
  d date := public.pb_user_today(p_user);
  n integer := 0;
begin
  if not (exists (select 1 from public.daily_activity where user_id = p_user and local_date = d and lessons_done > 0)
      and exists (select 1 from public.daily_activity where user_id = p_other and local_date = d and lessons_done > 0)) then
    d := d - 1;
  end if;
  while exists (select 1 from public.daily_activity where user_id = p_user and local_date = d and lessons_done > 0)
    and exists (select 1 from public.daily_activity where user_id = p_other and local_date = d and lessons_done > 0) loop
    n := n + 1;
    d := d - 1;
  end loop;
  return n;
end
$$;

-- ------------------------------------------------------------------ gifts
-- A gift moves 10 Boxcoins from one friend to another (nothing is created), once per friend per day.
create table public.gifts (
  id bigint generated always as identity primary key,
  sender uuid not null references auth.users (id) on delete cascade,
  receiver uuid not null references auth.users (id) on delete cascade,
  amount integer not null check (amount > 0),
  local_date date not null,
  seen boolean not null default false,
  created_at timestamptz not null default now(),
  unique (sender, receiver, local_date)
);
create index gifts_receiver_idx on public.gifts (receiver) where not seen;
alter table public.gifts enable row level security;
revoke all on public.gifts from anon, authenticated;

create function public.send_gift(p_user uuid)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := public.pb_require_account();
  v_amount constant integer := 10;
  v_balance integer;
  v_id bigint;
begin
  if not exists (
    select 1 from public.friendships
     where a = least(v_user, p_user) and b = greatest(v_user, p_user) and status = 'accepted'
  ) then
    raise exception 'not_friends' using errcode = 'P0002';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
  select coalesce(sum(delta), 0) into v_balance from public.wallet_ledger where user_id = v_user;
  if v_balance < v_amount then
    raise exception 'insufficient_boxcoins' using errcode = 'P0001';
  end if;
  begin
    insert into public.gifts (sender, receiver, amount, local_date)
      values (v_user, p_user, v_amount, public.pb_user_today(v_user))
      returning id into v_id;
  exception when unique_violation then
    raise exception 'gift_today' using errcode = 'P0001';
  end;
  insert into public.wallet_ledger (user_id, delta, reason) values (v_user, -v_amount, 'gift_sent');
  insert into public.wallet_ledger (user_id, delta, reason) values (p_user, v_amount, 'gift_received');
  return v_balance - v_amount;
end
$$;

-- Gifts you have not seen yet; asking marks them seen.
create function public.get_new_gifts()
returns table (sender_name text, amount integer)
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := public.pb_require_account();
begin
  return query
    with upd as (
      update public.gifts g set seen = true
       where g.receiver = v_user and not g.seen
      returning g.sender, g.amount, g.id
    )
    select p.display_name, upd.amount
      from upd join public.profiles p on p.id = upd.sender
     order by upd.id;
end
$$;

-- ------------------------------------------------------------------ get_friends: + shared streak, + gifted today
drop function public.get_friends();
create function public.get_friends()
returns table (
  user_id uuid,
  display_name text,
  relation text,
  streak integer,
  lessons integer,
  gold integer,
  outfits text[],
  shared_streak integer,
  gifted_today boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := public.pb_require_account();
  v_today date := public.pb_user_today(v_user);
begin
  return query
    select p.id,
           p.display_name,
           case when f.status = 'accepted' then 'friend'
                when f.requester = v_user then 'outgoing'
                else 'incoming' end,
           case when f.status = 'accepted' then public.pb_streak(p.id) else 0 end,
           case when f.status = 'accepted'
                then (select count(*)::integer from public.lesson_progress lp where lp.user_id = p.id) else 0 end,
           case when f.status = 'accepted'
                then (select count(*)::integer from public.lesson_progress lp
                       where lp.user_id = p.id and lp.stamp = 'gold') else 0 end,
           case when f.status = 'accepted'
                then coalesce((select array_agg(o.outfit_id order by o.outfit_id)
                                 from public.user_outfits o where o.user_id = p.id and o.equipped), '{}')
                else '{}'::text[] end,
           case when f.status = 'accepted' then public.pb_shared_streak(v_user, p.id) else 0 end,
           exists (select 1 from public.gifts g
                    where g.sender = v_user and g.receiver = p.id and g.local_date = v_today)
      from public.friendships f
      join public.profiles p on p.id = case when f.a = v_user then f.b else f.a end
     where v_user in (f.a, f.b)
     order by f.status desc, f.created_at;
end
$$;

revoke all on function public.pb_shared_streak(uuid, uuid), public.send_gift(uuid), public.get_new_gifts(),
  public.get_friends() from public, anon, authenticated;
grant execute on function public.send_gift(uuid), public.get_new_gifts(), public.get_friends() to authenticated;
