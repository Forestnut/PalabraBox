-- Weekly ranking among friends, plus a time-zone fix for shared streaks.

-- Shared streak: both people's "today" can differ by a day across time zones. Start counting from the
-- earlier of the two dates, so each calendar-date label compared is one both people have reached.
create or replace function public.pb_shared_streak(p_user uuid, p_other uuid)
returns integer
language plpgsql
stable
set search_path = public, pg_temp
as $$
declare
  d date := least(public.pb_user_today(p_user), public.pb_user_today(p_other));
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

-- This week (Monday to Sunday, in the caller's time zone): lessons finished by the caller and their
-- accepted friends, best first. Friends see nothing here that the friends list does not already show.
create function public.get_weekly_ranking()
returns table (
  user_id uuid,
  display_name text,
  is_me boolean,
  lessons integer,
  outfits text[]
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := public.pb_require_account();
  v_start date := date_trunc('week', public.pb_user_today(v_user)::timestamp)::date;
begin
  return query
    select p.id,
           p.display_name,
           p.id = v_user,
           coalesce((select sum(da.lessons_done)::integer from public.daily_activity da
                      where da.user_id = p.id and da.local_date >= v_start and da.local_date < v_start + 7), 0),
           coalesce((select array_agg(o.outfit_id order by o.outfit_id)
                       from public.user_outfits o where o.user_id = p.id and o.equipped), '{}')
      from public.profiles p
     where p.id = v_user
        or exists (select 1 from public.friendships f
                    where f.status = 'accepted' and f.a = least(v_user, p.id) and f.b = greatest(v_user, p.id))
     order by 4 desc, p.display_name nulls last, p.id;
end
$$;

revoke all on function public.get_weekly_ranking() from public, anon;
grant execute on function public.get_weekly_ranking() to authenticated;
