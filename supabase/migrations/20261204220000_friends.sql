-- Friends: add someone by their friend code, they accept, and then each sees the other's Boxik and a few
-- stats. Everything goes through RPCs; no table is readable by other people. A friend sees only: name,
-- worn outfits, day streak, lessons done and gold stamps. Never e-mail, Boxcoins or anything else.

-- ------------------------------------------------------------------ friend codes
create function public.pb_new_friend_code()
returns text
language plpgsql
volatile
set search_path = public, pg_temp
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- no 0/O/1/I
  v_code text;
  i integer;
begin
  loop
    v_code := '';
    for i in 1..8 loop
      v_code := v_code || substr(alphabet, 1 + floor(random() * 32)::integer, 1);
    end loop;
    exit when not exists (select 1 from public.profiles where friend_code = v_code);
  end loop;
  return v_code;
end
$$;

alter table public.profiles add column friend_code text;
update public.profiles set friend_code = public.pb_new_friend_code() where friend_code is null;
alter table public.profiles
  alter column friend_code set default public.pb_new_friend_code(),
  alter column friend_code set not null;
create unique index profiles_friend_code_key on public.profiles (friend_code);

-- ------------------------------------------------------------------ friendships (RPC only)
create table public.friendships (
  a uuid not null references auth.users (id) on delete cascade,
  b uuid not null references auth.users (id) on delete cascade,
  requester uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a < b),
  check (requester in (a, b))
);
create index friendships_b_idx on public.friendships (b);
create index friendships_requester_idx on public.friendships (requester);
alter table public.friendships enable row level security;
revoke all on public.friendships from anon, authenticated;

-- ------------------------------------------------------------------ helpers
create function public.pb_require_account()
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null or exists (select 1 from auth.users u where u.id = v_user and u.is_anonymous) then
    raise exception 'account required' using errcode = '28000';
  end if;
  return v_user;
end
$$;

-- consecutive local days with a finished lesson, ending today or yesterday
create function public.pb_streak(p_user uuid)
returns integer
language plpgsql
stable
set search_path = public, pg_temp
as $$
declare
  d date := public.pb_user_today(p_user);
  n integer := 0;
begin
  if not exists (select 1 from public.daily_activity where user_id = p_user and local_date = d and lessons_done > 0) then
    d := d - 1;
  end if;
  while exists (select 1 from public.daily_activity where user_id = p_user and local_date = d and lessons_done > 0) loop
    n := n + 1;
    d := d - 1;
  end loop;
  return n;
end
$$;

-- ------------------------------------------------------------------ RPCs
create function public.get_my_friend_code()
returns text
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := public.pb_require_account();
begin
  return (select friend_code from public.profiles where id = v_user);
end
$$;

create function public.send_friend_request(p_code text)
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
  if (select count(*) from public.friendships where v_user in (a, b)) >= 100 then
    raise exception 'too_many' using errcode = 'P0001';
  end if;
  v_a := least(v_user, v_other);
  v_b := greatest(v_user, v_other);
  -- both asked each other: that is a yes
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

create function public.respond_friend_request(p_user uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := public.pb_require_account();
begin
  if p_accept then
    update public.friendships set status = 'accepted'
     where a = least(v_user, p_user) and b = greatest(v_user, p_user)
       and status = 'pending' and requester = p_user;
  else
    delete from public.friendships
     where a = least(v_user, p_user) and b = greatest(v_user, p_user)
       and status = 'pending' and requester = p_user;
  end if;
  if not found then
    raise exception 'no_request' using errcode = 'P0002';
  end if;
end
$$;

-- Removes a friend, or withdraws a request you sent.
create function public.remove_friend(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := public.pb_require_account();
begin
  delete from public.friendships
   where a = least(v_user, p_user) and b = greatest(v_user, p_user);
end
$$;

-- Friends and open requests. Stats are filled in only for accepted friends.
create function public.get_friends()
returns table (
  user_id uuid,
  display_name text,
  relation text,
  streak integer,
  lessons integer,
  gold integer,
  outfits text[]
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := public.pb_require_account();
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
                else '{}'::text[] end
      from public.friendships f
      join public.profiles p on p.id = case when f.a = v_user then f.b else f.a end
     where v_user in (f.a, f.b)
     order by f.status desc, f.created_at;
end
$$;

revoke all on function public.pb_new_friend_code(), public.pb_require_account(), public.pb_streak(uuid),
  public.get_my_friend_code(), public.send_friend_request(text), public.respond_friend_request(uuid, boolean),
  public.remove_friend(uuid), public.get_friends() from public, anon, authenticated;
grant execute on function public.get_my_friend_code(), public.send_friend_request(text),
  public.respond_friend_request(uuid, boolean), public.remove_friend(uuid), public.get_friends()
  to authenticated;
