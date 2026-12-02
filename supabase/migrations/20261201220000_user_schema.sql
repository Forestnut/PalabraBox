-- User schema (stage 2 foundation): profiles, enrollments, lesson progress, daily activity ("tape")
-- and the append-only Boxcoin ledger.
--
-- Guests are anonymous Supabase users, so every row hangs off auth.users(id). Clients read their own
-- rows; progress, activity and coins are written ONLY by complete_lesson() (SECURITY DEFINER), which
-- validates the results — a client cannot award itself Boxcoins.

create type public.stamp_level as enum ('bronze', 'silver', 'gold');

-- ------------------------------------------------------------------ profiles
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) between 1 and 40),
  ui_lang text not null default 'es' references public.languages (code),
  timezone text not null default 'Europe/Madrid',
  daily_goal integer not null default 1 check (daily_goal between 1 and 10),
  created_at timestamptz not null default now()
);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- users that existed before this migration
insert into public.profiles (id) select id from auth.users on conflict do nothing;

-- ------------------------------------------------------------------ enrollments
create table public.enrollments (
  user_id uuid not null references auth.users (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  started_at timestamptz not null default now(),
  primary key (user_id, course_id)
);

create index enrollments_course_idx on public.enrollments (course_id);

-- ------------------------------------------------------------------ lesson progress (written by RPC only)
create table public.lesson_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  stamp public.stamp_level not null,
  best_accuracy numeric(4, 3) not null check (best_accuracy between 0 and 1),
  completions integer not null default 1 check (completions > 0),
  last_completed_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create index lesson_progress_lesson_idx on public.lesson_progress (lesson_id);

-- ------------------------------------------------------------------ daily activity = Tape / Taśma (RPC only)
create table public.daily_activity (
  user_id uuid not null references auth.users (id) on delete cascade,
  local_date date not null,
  lessons_done integer not null default 0 check (lessons_done >= 0),
  primary key (user_id, local_date)
);
create index daily_activity_recent_idx on public.daily_activity (user_id, local_date desc);

-- ------------------------------------------------------------------ Boxcoin ledger (append-only, RPC only)
create table public.wallet_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  delta integer not null check (delta <> 0),
  reason text not null,
  ref uuid,
  created_at timestamptz not null default now()
);
create index wallet_ledger_user_idx on public.wallet_ledger (user_id, created_at desc);

-- ------------------------------------------------------------------ RLS
alter table public.profiles enable row level security;
alter table public.enrollments enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.daily_activity enable row level security;
alter table public.wallet_ledger enable row level security;

create policy profiles_select on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy enrollments_select on public.enrollments for select to authenticated using (user_id = (select auth.uid()));
create policy enrollments_insert on public.enrollments for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.courses c where c.id = course_id) -- RLS limits courses to beta/live
  );
create policy enrollments_delete on public.enrollments for delete to authenticated using (user_id = (select auth.uid()));
create policy lesson_progress_select on public.lesson_progress for select to authenticated using (user_id = (select auth.uid()));
create policy daily_activity_select on public.daily_activity for select to authenticated using (user_id = (select auth.uid()));
create policy wallet_ledger_select on public.wallet_ledger for select to authenticated using (user_id = (select auth.uid()));

-- Explicit privileges (independent of the platform's default grants).
revoke all on public.profiles, public.enrollments, public.lesson_progress, public.daily_activity, public.wallet_ledger
  from anon, authenticated;
grant select on public.profiles, public.enrollments, public.lesson_progress, public.daily_activity, public.wallet_ledger
  to authenticated;
grant update (display_name, ui_lang, timezone, daily_goal) on public.profiles to authenticated;
grant insert (user_id, course_id), delete on public.enrollments to authenticated;

-- ------------------------------------------------------------------ complete_lesson
-- p_results = {"correct": int, "total": int} (first-try answers of one finished run).
-- Stamp: gold >= 95 %, silver >= 80 %, otherwise bronze. Coins: 10 for the first completion of a
-- lesson, 5 for each later stamp upgrade, nothing for a repeat at the same level.
create function public.complete_lesson(p_lesson_id uuid, p_results jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_correct integer;
  v_total integer;
  v_accuracy numeric;
  v_stamp public.stamp_level;
  v_old public.lesson_progress;
  v_coins integer := 0;
  v_first boolean := false;
  v_tz text;
  v_today date;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  if jsonb_typeof(p_results) is distinct from 'object'
     or jsonb_typeof(p_results -> 'correct') is distinct from 'number'
     or jsonb_typeof(p_results -> 'total') is distinct from 'number' then
    raise exception 'results must be {"correct": int, "total": int}' using errcode = '22023';
  end if;
  v_correct := (p_results ->> 'correct')::numeric::integer;
  v_total := (p_results ->> 'total')::numeric::integer;
  if v_total < 1 or v_total > 200 or v_correct < 0 or v_correct > v_total then
    raise exception 'inconsistent results' using errcode = '22023';
  end if;

  -- the lesson must belong to a beta/live course (this function bypasses RLS, so check it here)
  if not exists (
    select 1 from public.lessons l
      join public.units u on u.id = l.unit_id
      join public.courses c on c.id = u.course_id
     where l.id = p_lesson_id and c.status in ('beta', 'live')
  ) then
    raise exception 'lesson not found' using errcode = 'P0002';
  end if;

  -- A run can never claim more answers than the lesson has exercises (a lesson with none counts as 1).
  -- Answers are graded on the device, so this bounds, but cannot prove, the claimed score; the coin
  -- payout is capped per lesson (10 first time + at most two 5-coin stamp upgrades) so farming does not scale.
  if v_total > greatest((select count(*) from public.exercises where lesson_id = p_lesson_id), 1) then
    raise exception 'inconsistent results' using errcode = '22023';
  end if;

  v_accuracy := round(v_correct::numeric / v_total, 3);
  v_stamp := case when v_accuracy >= 0.95 then 'gold' when v_accuracy >= 0.8 then 'silver' else 'bronze' end;

  select * into v_old from public.lesson_progress where user_id = v_user and lesson_id = p_lesson_id for update;
  if not found then
    v_first := true;
    v_coins := 10;
    insert into public.lesson_progress (user_id, lesson_id, stamp, best_accuracy)
      values (v_user, p_lesson_id, v_stamp, v_accuracy);
  else
    if v_stamp > v_old.stamp then v_coins := 5; end if;
    update public.lesson_progress
       set stamp = greatest(stamp, v_stamp),
           best_accuracy = greatest(best_accuracy, v_accuracy),
           completions = completions + 1,
           last_completed_at = now()
     where user_id = v_user and lesson_id = p_lesson_id;
  end if;

  if v_coins > 0 then
    insert into public.wallet_ledger (user_id, delta, reason, ref)
      values (v_user, v_coins, case when v_first then 'lesson_first' else 'stamp_upgrade' end, p_lesson_id);
  end if;

  select timezone into v_tz from public.profiles where id = v_user;
  begin
    v_today := (now() at time zone coalesce(v_tz, 'UTC'))::date;
  exception when invalid_parameter_value then
    v_today := (now() at time zone 'UTC')::date;
  end;
  insert into public.daily_activity (user_id, local_date, lessons_done)
    values (v_user, v_today, 1)
    on conflict (user_id, local_date) do update set lessons_done = public.daily_activity.lessons_done + 1;

  return jsonb_build_object(
    'stamp', (select stamp from public.lesson_progress where user_id = v_user and lesson_id = p_lesson_id),
    'accuracy', v_accuracy,
    'coins_awarded', v_coins,
    'first_completion', v_first
  );
end
$$;

revoke all on function public.complete_lesson(uuid, jsonb) from public, anon;
grant execute on function public.complete_lesson(uuid, jsonb) to authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
