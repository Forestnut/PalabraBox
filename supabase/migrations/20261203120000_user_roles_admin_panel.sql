-- Roles instead of a bare admin flag, an owner-readable user overview and the two functions the in-app
-- admin panel uses. Clients still have no UPDATE grant on profiles.role: only the project owner (SQL
-- editor / service role) or an existing admin through admin_set_role() can change it.
--
-- Make yourself admin:  update public.profiles set role = 'admin' where id = (select id from auth.users where email = '...');
-- Switch the tools off: update public.profiles set role = 'user';

create type public.app_role as enum ('user', 'admin');

alter table public.profiles add column role public.app_role not null default 'user';
update public.profiles set role = 'admin' where is_admin;
alter table public.profiles drop column is_admin;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce((select p.role = 'admin' from public.profiles p where p.id = auth.uid()), false)
$$;

-- Everything the owner wants to see about a user in one place (Table Editor / SQL editor). Owned by the
-- migration role and closed to API roles: it reads auth.users, so it must never be reachable from the app.
create view public.admin_users as
select
  u.id as user_id,
  u.email,
  p.display_name,
  p.role,
  coalesce((select string_agg(i.provider, ', ' order by i.provider) from auth.identities i where i.user_id = u.id), '') as providers,
  u.created_at,
  u.last_sign_in_at,
  (select count(*) from public.lesson_progress lp where lp.user_id = u.id)::integer as lessons_done,
  coalesce((select sum(w.delta) from public.wallet_ledger w where w.user_id = u.id), 0)::integer as boxcoins
from auth.users u
left join public.profiles p on p.id = u.id;

revoke all on public.admin_users from public, anon, authenticated;

-- The same overview for the in-app panel; admins only.
create function public.admin_list_users()
returns table (
  user_id uuid,
  email text,
  display_name text,
  role public.app_role,
  providers text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  lessons_done integer,
  boxcoins integer
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.pb_require_admin();
  return query
    select v.user_id, v.email::text, v.display_name, v.role, v.providers, v.created_at, v.last_sign_in_at,
           v.lessons_done, v.boxcoins
    from public.admin_users v
    order by v.created_at desc;
end
$$;

-- Promote or demote someone else. An admin cannot change their own role and at least one admin always remains.
create function public.admin_set_role(p_user_id uuid, p_role public.app_role)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin uuid;
begin
  -- Role changes run one at a time and the admin check happens after the lock, so two admins demoting each
  -- other at once cannot both pass it and leave the project without an admin.
  perform pg_advisory_xact_lock(hashtext('palabrabox.admin_set_role'));
  v_admin := public.pb_require_admin();
  if p_user_id = v_admin then
    raise exception 'you cannot change your own role' using errcode = '42501';
  end if;
  update public.profiles set role = p_role where id = p_user_id;
  if not found then
    raise exception 'unknown user' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where role = 'admin') then
    raise exception 'there must be at least one admin' using errcode = '23514';
  end if;
end
$$;

revoke all on function public.admin_list_users() from public, anon;
revoke all on function public.admin_set_role(uuid, public.app_role) from public, anon;
grant execute on function public.admin_list_users() to authenticated;
grant execute on function public.admin_set_role(uuid, public.app_role) to authenticated;
