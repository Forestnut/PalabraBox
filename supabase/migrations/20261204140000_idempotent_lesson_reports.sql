-- Idempotent lesson reports.
--
-- The app now queues a finished lesson when complete_lesson cannot be reached (offline, 5xx) and replays it
-- later. If the server had already committed the first call and only the response was lost, the replay
-- counted the same run twice (completions and daily activity). The client now sends a run id (a uuid made
-- when the lesson ends); a repeated id returns the verdict of the first call and changes nothing.
--
-- p_run_id stays optional so a cached older app version, which sends no id, keeps working as before.

create table public.lesson_report_runs (
  user_id uuid not null references auth.users (id) on delete cascade,
  run_id uuid not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, run_id)
);

-- Only complete_lesson (security definer) touches this table: no client privilege, no policy.
alter table public.lesson_report_runs enable row level security;
revoke all on public.lesson_report_runs from public, anon, authenticated;

drop function public.complete_lesson(uuid, jsonb);
create function public.complete_lesson(p_lesson_id uuid, p_answers jsonb, p_run_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_playable uuid[];
  v_item jsonb;
  v_id uuid;
  v_seen uuid[] := '{}';
  v_correct integer := 0;
  v_total integer;
  v_result jsonb;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  if p_run_id is not null then
    -- serialise concurrent replays of the same run, then answer a known run from the stored verdict
    perform pg_advisory_xact_lock(hashtextextended(v_user::text || p_run_id::text, 0));
    select r.result into v_result
      from public.lesson_report_runs r
     where r.user_id = v_user and r.run_id = p_run_id;
    if found then
      return v_result;
    end if;
  end if;

  if jsonb_typeof(p_answers) is distinct from 'array' or jsonb_array_length(p_answers) > 200 then
    raise exception 'answers must be a list of {"exercise_id", "answer"}' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.lessons l
      join public.units u on u.id = l.unit_id
      join public.courses c on c.id = u.course_id
     where l.id = p_lesson_id and c.status in ('beta', 'live')
  ) then
    raise exception 'lesson not found' using errcode = 'P0002';
  end if;

  select coalesce(array_agg(x.id), '{}') into v_playable
    from public.exercises x
   where x.lesson_id = p_lesson_id and public.pb_playable_type(x.type);

  for v_item in select * from jsonb_array_elements(p_answers) loop
    if jsonb_typeof(v_item) is distinct from 'object'
       or jsonb_typeof(v_item -> 'exercise_id') is distinct from 'string'
       or jsonb_typeof(v_item -> 'answer') is distinct from 'string'
       or length(v_item ->> 'answer') > 2000 then
      raise exception 'each answer must be {"exercise_id": text, "answer": text}' using errcode = '22023';
    end if;
    begin
      v_id := (v_item ->> 'exercise_id')::uuid;
    exception when invalid_text_representation then
      raise exception 'bad exercise id' using errcode = '22023';
    end;
    if not (v_id = any (v_playable)) or v_id = any (v_seen) then
      raise exception 'answers must be unique and belong to the lesson' using errcode = '22023';
    end if;
    v_seen := v_seen || v_id;
    if public.pb_grade_exercise(v_id, v_item ->> 'answer') then
      v_correct := v_correct + 1;
    end if;
  end loop;

  v_total := coalesce(array_length(v_playable, 1), 0);
  if v_total = 0 then
    v_correct := 1;
    v_total := 1;
  end if;

  v_result := public.pb_record_lesson_run(v_user, p_lesson_id, v_correct, v_total);

  if p_run_id is not null then
    insert into public.lesson_report_runs (user_id, run_id, result) values (v_user, p_run_id, v_result);
    -- run ids only matter while a report can still be queued (the app keeps them 30 days)
    delete from public.lesson_report_runs where user_id = v_user and created_at < now() - interval '45 days';
  end if;
  return v_result;
end
$$;

revoke all on function public.complete_lesson(uuid, jsonb, uuid) from public, anon;
grant execute on function public.complete_lesson(uuid, jsonb, uuid) to authenticated;
