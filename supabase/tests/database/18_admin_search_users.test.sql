-- Admin user search.
begin;
select no_plan();

insert into auth.users (id, email, is_anonymous) values
  ('a0000000-0000-4000-8000-00000000000a', 'ola@example.com', false),
  ('b0000000-0000-4000-8000-00000000000b', 'bartek@example.com', false),
  ('c0000000-0000-4000-8000-00000000000c', 'celina@example.com', false);
update public.profiles set display_name = 'Ola' where id = 'a0000000-0000-4000-8000-00000000000a';
update public.profiles set role = 'admin' where id = 'b0000000-0000-4000-8000-00000000000b';

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-00000000000a', true);
select throws_ok($$select * from public.admin_search_users('')$$, '42501', null, 'search needs the flag');

select set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-00000000000b', true);
select is((select count(*)::int from public.admin_search_users('')), 3, 'empty query lists everyone');
select is((select max(total) from public.admin_search_users('')), 3::bigint, 'with the total');
select is((select count(*)::int from public.admin_search_users('', 2, 0)), 2, 'a page is limited');
select is((select max(total) from public.admin_search_users('', 2, 0)), 3::bigint, 'but the total stays');
select is((select count(*)::int from public.admin_search_users('', 2, 2)), 1, 'the next page has the rest');
select is((select array_agg(email::text) from public.admin_search_users('CELINA')), array['celina@example.com'], 'e-mail search ignores case');
select is((select array_agg(display_name) from public.admin_search_users('ol')), array['Ola'], 'name search is a substring');
select is((select count(*)::int from public.admin_search_users('%')), 0, 'a percent sign is not a wildcard');
select is((select count(*)::int from public.admin_search_users('nobody')), 0, 'no match, no rows');

select * from finish();
rollback;
