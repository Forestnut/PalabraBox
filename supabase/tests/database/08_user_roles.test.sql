-- Roles, the owner's admin_users view and the admin panel functions.
begin;
select no_plan();

insert into auth.users (id, email, last_sign_in_at) values
  ('a0000000-0000-4000-8000-00000000000a', 'ann@example.com', now()),
  ('b0000000-0000-4000-8000-00000000000b', 'bob@example.com', null),
  ('c0000000-0000-4000-8000-00000000000c', 'cy@example.com', null);
insert into auth.identities (user_id, provider) values
  ('a0000000-0000-4000-8000-00000000000a', 'google'),
  ('b0000000-0000-4000-8000-00000000000b', 'email');

select is((select role::text from public.profiles where id = 'a0000000-0000-4000-8000-00000000000a'), 'user', 'new profiles are plain users');
select is((select email from public.admin_users where user_id = 'b0000000-0000-4000-8000-00000000000b'), 'bob@example.com', 'owner view shows the e-mail');
select is((select providers from public.admin_users where user_id = 'a0000000-0000-4000-8000-00000000000a'), 'google', 'owner view shows the sign-in provider');

update public.profiles set role = 'admin' where id = 'a0000000-0000-4000-8000-00000000000a';

-- ordinary user
set local role authenticated;
select set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-00000000000b', true);
select is(public.is_admin(), false, 'bob is not an admin');
select throws_ok($$select * from public.admin_list_users()$$, '42501', null, 'bob cannot list users');
select throws_ok($$select public.admin_set_role('c0000000-0000-4000-8000-00000000000c', 'admin')$$, '42501', null, 'bob cannot change roles');
select throws_ok($$select * from public.admin_users$$, '42501', null, 'the view is closed to the API');
select throws_ok($$update public.profiles set role = 'admin'$$, '42501', null, 'bob cannot write his own role');

-- admin
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-00000000000a', true);
select is(public.is_admin(), true, 'ann is an admin');
select is((select count(*)::int from public.admin_list_users()), 3, 'the admin sees every user');
select is((select role::text from public.admin_list_users() where email = 'ann@example.com'), 'admin', 'with their role');
select public.admin_set_role('c0000000-0000-4000-8000-00000000000c', 'admin');
select is((select role::text from public.admin_list_users() where email = 'cy@example.com'), 'admin', 'an admin can promote someone');
select public.admin_set_role('c0000000-0000-4000-8000-00000000000c', 'user');
select is((select role::text from public.admin_list_users() where email = 'cy@example.com'), 'user', 'and demote them again');
select throws_ok($$select public.admin_set_role('a0000000-0000-4000-8000-00000000000a', 'user')$$, '42501', null, 'nobody changes their own role');
select throws_ok($$select public.admin_set_role('d0000000-0000-4000-8000-00000000000d', 'admin')$$, '22023', null, 'unknown users are refused');

-- the lock is released at commit; the invariant itself: an admin who was demoted meanwhile is refused
reset role;
update public.profiles set role = 'user' where id = 'a0000000-0000-4000-8000-00000000000a';
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-00000000000a', true);
select throws_ok($$select public.admin_set_role('b0000000-0000-4000-8000-00000000000b', 'admin')$$, '42501', null, 'a demoted admin loses the right at once');

-- anon
reset role;
set local role anon;
select throws_ok($$select * from public.admin_list_users()$$, '42501', null, 'anon cannot list users');

select * from finish();
rollback;
