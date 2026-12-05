-- "Practice your mistakes" per account, so the list follows the learner to another device.
-- The device pushes the exercises it got wrong (and the ones it has since fixed) and gets the merged
-- list back in one call. A fix is a tombstone (cleared_at): it beats an older copy of the mistake still
-- held by another device, while a newer miss wins over it again.

create table public.practice_mistakes (
  user_id uuid not null references auth.users (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  course_slug text not null check (course_slug ~ '^[a-z]{2}-[a-z]{2}$'),
  missed_at timestamptz not null,
  cleared_at timestamptz,
  primary key (user_id, exercise_id)
);

create index practice_mistakes_exercise_id_idx on public.practice_mistakes (exercise_id);
create index practice_mistakes_lesson_id_idx on public.practice_mistakes (lesson_id);

alter table public.practice_mistakes enable row level security;
create policy practice_mistakes_select on public.practice_mistakes for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.practice_mistakes from anon, authenticated;
grant select on public.practice_mistakes to authenticated;

-- p_missed:  [{ "id": <exercise uuid>, "course": "pl-es", "at": <iso> }]
-- p_cleared: [{ "id": <exercise uuid>, "at": <iso> }]
-- Returns the exercises that are currently mistakes (at most 200, newest first).
create function public.sync_mistakes(p_missed jsonb default '[]', p_cleared jsonb default '[]')
returns table (id uuid, lesson_id uuid, course text, at timestamptz)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null or exists (select 1 from auth.users u where u.id = v_user and u.is_anonymous) then
    raise exception 'account required' using errcode = '28000';
  end if;
  if jsonb_typeof(p_missed) is distinct from 'array' or jsonb_array_length(p_missed) > 500
     or jsonb_typeof(p_cleared) is distinct from 'array' or jsonb_array_length(p_cleared) > 500 then
    raise exception 'invalid mistakes' using errcode = '22023';
  end if;

  insert into public.practice_mistakes as m (user_id, exercise_id, lesson_id, course_slug, missed_at)
  select v_user, e.id, e.lesson_id, x.course, least(x.at, now())
    from jsonb_to_recordset(p_missed) as x (id uuid, course text, at timestamptz)
    join public.exercises e on e.id = x.id
   where x.course ~ '^[a-z]{2}-[a-z]{2}$' and x.at is not null
  on conflict (user_id, exercise_id) do update
    set missed_at = excluded.missed_at, course_slug = excluded.course_slug
    where excluded.missed_at > m.missed_at;

  update public.practice_mistakes m
     set cleared_at = least(x.at, now())
    from jsonb_to_recordset(p_cleared) as x (id uuid, at timestamptz)
   where m.user_id = v_user and m.exercise_id = x.id and x.at is not null
     and x.at >= m.missed_at and (m.cleared_at is null or x.at > m.cleared_at);

  -- keep the newest 200 active mistakes; drop fixed ones that are long gone
  delete from public.practice_mistakes m
   where m.user_id = v_user
     and (m.cleared_at is not null and m.cleared_at >= m.missed_at and m.cleared_at < now() - interval '30 days'
          or m.exercise_id in (
            select a.exercise_id from public.practice_mistakes a
             where a.user_id = v_user and (a.cleared_at is null or a.missed_at > a.cleared_at)
             order by a.missed_at desc offset 200));

  return query
    select m.exercise_id, m.lesson_id, m.course_slug, m.missed_at
      from public.practice_mistakes m
     where m.user_id = v_user and (m.cleared_at is null or m.missed_at > m.cleared_at)
     order by m.missed_at desc;
end
$$;

revoke all on function public.sync_mistakes(jsonb, jsonb) from public, anon;
grant execute on function public.sync_mistakes(jsonb, jsonb) to authenticated;
