-- Owner test tools: take a completion back, for one lesson or a whole unit. The lesson stops counting as done
-- and the Boxcoins it paid are removed again; daily activity (the streak) is left alone.

create function public.admin_undo_lesson(p_lesson_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := public.pb_require_admin();
begin
  delete from public.lesson_progress where user_id = v_user and lesson_id = p_lesson_id;
  delete from public.wallet_ledger
    where user_id = v_user and ref = p_lesson_id and reason in ('lesson_first', 'stamp_upgrade');
end
$$;

-- Returns how many lessons of the unit were taken back.
create function public.admin_undo_unit(p_unit_id uuid)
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
      and ref in (select l.id from public.lessons l where l.unit_id = p_unit_id);
  with gone as (
    delete from public.lesson_progress lp
      where lp.user_id = v_user
        and lp.lesson_id in (select l.id from public.lessons l where l.unit_id = p_unit_id)
      returning 1
  )
  select count(*)::integer into v_count from gone;
  return v_count;
end
$$;

revoke all on function public.admin_undo_lesson(uuid) from public, anon;
revoke all on function public.admin_undo_unit(uuid) from public, anon;
grant execute on function public.admin_undo_lesson(uuid) to authenticated;
grant execute on function public.admin_undo_unit(uuid) to authenticated;
