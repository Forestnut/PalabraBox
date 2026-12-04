-- Daily quests: "finish N lessons today" for 5 / 15 / 30 Boxcoins. Progress comes from daily_activity
-- (written only by verified lesson runs); a claim pays once per quest per local day, through the ledger.

create table public.quest_claims (
  user_id uuid not null references auth.users (id) on delete cascade,
  quest_id text not null,
  local_date date not null,
  claimed_at timestamptz not null default now(),
  primary key (user_id, quest_id, local_date)
);
alter table public.quest_claims enable row level security;
create policy quest_claims_select on public.quest_claims for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.quest_claims from anon, authenticated;
grant select on public.quest_claims to authenticated;

-- quest id -> lessons needed and coins paid; no row for an id that does not exist
create function public.pb_quest(p_id text, out target integer, out reward integer)
language sql
immutable
set search_path = public, pg_temp
as $$
  select v.target, v.reward
    from (values ('lessons_1', 1, 5), ('lessons_3', 3, 15), ('lessons_5', 5, 30)) as v (id, target, reward)
   where v.id = p_id
$$;

-- the person's current date in their own time zone (UTC when unset or invalid)
create function public.pb_user_today(p_user uuid)
returns date
language plpgsql
stable
set search_path = public, pg_temp
as $$
declare
  v_tz text;
begin
  select timezone into v_tz from public.profiles where id = p_user;
  begin
    return (now() at time zone coalesce(v_tz, 'UTC'))::date;
  exception when invalid_parameter_value then
    return (now() at time zone 'UTC')::date;
  end;
end
$$;

create function public.get_daily_quests()
returns table (quest_id text, target integer, reward integer, progress integer, claimed boolean)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_today date;
  v_done integer;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  v_today := public.pb_user_today(v_user);
  select coalesce(max(lessons_done), 0) into v_done
    from public.daily_activity where user_id = v_user and local_date = v_today;
  return query
    select q.id, q.target, q.reward, least(v_done, q.target),
           exists (select 1 from public.quest_claims c
                    where c.user_id = v_user and c.quest_id = q.id and c.local_date = v_today)
      from (values ('lessons_1'), ('lessons_3'), ('lessons_5')) as ids (id)
      cross join lateral public.pb_quest(ids.id) as q0
      cross join lateral (select ids.id, q0.target, q0.reward) as q (id, target, reward)
     order by q.target;
end
$$;

-- Pays a finished quest once per day; returns the new balance.
create function public.claim_quest(p_quest_id text)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_target integer;
  v_reward integer;
  v_today date;
  v_done integer;
  v_balance integer;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select q.target, q.reward into v_target, v_reward from public.pb_quest(p_quest_id) q;
  if v_target is null then
    raise exception 'unknown quest' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
  v_today := public.pb_user_today(v_user);
  select coalesce(max(lessons_done), 0) into v_done
    from public.daily_activity where user_id = v_user and local_date = v_today;
  if v_done < v_target then
    raise exception 'quest_not_done' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.quest_claims
              where user_id = v_user and quest_id = p_quest_id and local_date = v_today) then
    raise exception 'already_claimed' using errcode = 'P0001';
  end if;
  insert into public.quest_claims (user_id, quest_id, local_date) values (v_user, p_quest_id, v_today);
  insert into public.wallet_ledger (user_id, delta, reason)
    values (v_user, v_reward, 'quest_' || p_quest_id);
  select coalesce(sum(delta), 0) into v_balance from public.wallet_ledger where user_id = v_user;
  return v_balance;
end
$$;

-- The owner's test reset forgets quest claims as well.
create or replace function public.admin_reset_my_progress()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := public.pb_require_admin();
begin
  delete from public.lesson_progress where user_id = v_user;
  delete from public.daily_activity where user_id = v_user;
  delete from public.wallet_ledger where user_id = v_user;
  delete from public.user_outfits where user_id = v_user;
  delete from public.quest_claims where user_id = v_user;
end
$$;

revoke all on function public.pb_quest(text), public.pb_user_today(uuid), public.get_daily_quests(),
  public.claim_quest(text) from public, anon, authenticated;
grant execute on function public.get_daily_quests(), public.claim_quest(text) to authenticated;
