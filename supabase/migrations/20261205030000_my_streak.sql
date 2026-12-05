-- The signed-in user's day streak as the server counts it (days in a row with a finished lesson,
-- ending today or yesterday), so the streak survives a new device or cleared browser data.
create function public.get_my_streak()
returns table (streak integer, last_active date)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_streak integer;
  v_today date;
begin
  if v_user is null then
    return;
  end if;
  v_streak := public.pb_streak(v_user);
  v_today := public.pb_user_today(v_user);
  -- the newest day of the run, in the user's own calendar: today, or yesterday when today is still open
  return query
    select v_streak,
           case
             when v_streak = 0 then null
             when exists (select 1 from public.daily_activity
                           where user_id = v_user and local_date = v_today and lessons_done > 0) then v_today
             else v_today - 1
           end;
end
$$;

revoke all on function public.get_my_streak() from public, anon;
grant execute on function public.get_my_streak() to authenticated;
