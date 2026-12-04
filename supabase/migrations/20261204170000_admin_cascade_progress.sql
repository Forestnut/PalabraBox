-- Owner test tools on the path are cascading, like the path itself: the path is linear, so completing a lesson
-- completes everything before it, and taking one back takes back everything after it. Both work in one call,
-- in path order (units.sort, then lessons.sort), so the app updates once instead of one unit at a time.

-- Lessons of the course in path order, with their position.
create function public.pb_path_order(p_lesson_id uuid)
returns table (lesson_id uuid, pos bigint)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select l.id, row_number() over (order by u.sort, l.sort)
  from public.lessons l
  join public.units u on u.id = l.unit_id
  where u.course_id = (
    select u2.course_id from public.lessons l2 join public.units u2 on u2.id = l2.unit_id where l2.id = p_lesson_id
  )
$$;

-- A perfect run of this lesson and every earlier one that is not done yet. Returns how many were completed.
create function public.admin_complete_through(p_lesson_id uuid)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := public.pb_require_admin();
  v_lesson uuid;
  v_count integer := 0;
begin
  for v_lesson in
    select o.lesson_id from public.pb_path_order(p_lesson_id) o
    where o.pos <= (select p.pos from public.pb_path_order(p_lesson_id) p where p.lesson_id = p_lesson_id)
      and not exists (
        select 1 from public.lesson_progress lp where lp.user_id = v_user and lp.lesson_id = o.lesson_id
      )
    order by o.pos
  loop
    perform public.pb_record_lesson_run(v_user, v_lesson, 1, 1);
    v_count := v_count + 1;
  end loop;
  return v_count;
end
$$;

-- Takes this lesson and every later one back (stamps and the Boxcoins they paid). Returns how many were undone.
create function public.admin_undo_from(p_lesson_id uuid)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := public.pb_require_admin();
  v_count integer;
begin
  delete from public.wallet_ledger
    where user_id = v_user
      and reason in ('lesson_first', 'stamp_upgrade')
      and ref in (
        select o.lesson_id from public.pb_path_order(p_lesson_id) o
        where o.pos >= (select p.pos from public.pb_path_order(p_lesson_id) p where p.lesson_id = p_lesson_id)
      );
  with gone as (
    delete from public.lesson_progress lp
      where lp.user_id = v_user
        and lp.lesson_id in (
          select o.lesson_id from public.pb_path_order(p_lesson_id) o
          where o.pos >= (select p.pos from public.pb_path_order(p_lesson_id) p where p.lesson_id = p_lesson_id)
        )
      returning 1
  )
  select count(*)::integer into v_count from gone;
  return v_count;
end
$$;

revoke all on function public.pb_path_order(uuid) from public, anon, authenticated;
revoke all on function public.admin_complete_through(uuid) from public, anon;
revoke all on function public.admin_undo_from(uuid) from public, anon;
grant execute on function public.admin_complete_through(uuid) to authenticated;
grant execute on function public.admin_undo_from(uuid) to authenticated;
