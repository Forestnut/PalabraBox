-- Admin user search with paging, so the panel keeps working with thousands of users.
-- p_query matches the name or the e-mail (case-insensitive, substring). total is the number of matches.

create function public.admin_search_users(p_query text default '', p_limit integer default 20, p_offset integer default 0)
returns table (
  user_id uuid,
  email text,
  display_name text,
  role public.app_role,
  providers text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  lessons_done integer,
  boxcoins integer,
  total bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_like text := '%' || replace(replace(replace(trim(coalesce(p_query, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  perform public.pb_require_admin();
  return query
    select v.user_id, v.email::text, v.display_name, v.role, v.providers, v.created_at, v.last_sign_in_at,
           v.lessons_done, v.boxcoins, count(*) over ()
      from public.admin_users v
     where v_like = '%%' or v.email ilike v_like or v.display_name ilike v_like
     order by v.created_at desc, v.user_id
     limit least(greatest(coalesce(p_limit, 20), 1), 50)
    offset greatest(coalesce(p_offset, 0), 0);
end
$$;

revoke all on function public.admin_search_users(text, integer, integer) from public, anon;
grant execute on function public.admin_search_users(text, integer, integer) to authenticated;
