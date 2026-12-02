-- delete_my_account: removes only the caller and everything that hangs off the account.
begin;
select no_plan();

insert into public.courses (id, slug, source_lang, target_lang, status) values
  ('10000000-0000-4000-8000-00000000000a', 'es-en', 'es', 'en', 'live');
insert into public.units (id, course_id, slug, sort) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-00000000000a', 'greetings', 1);
insert into public.lessons (id, unit_id, slug, sort) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'hello', 1);
insert into public.exercises (lesson_id, sort, type, payload)
  select '30000000-0000-4000-8000-000000000001', g, 'picture_choice', '{}' from generate_series(1, 10) g;
insert into auth.users (id, is_anonymous) values
  ('a0000000-0000-4000-8000-00000000000a', false),
  ('b0000000-0000-4000-8000-00000000000b', false);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-00000000000a', true);
select public.complete_lesson('30000000-0000-4000-8000-000000000001', '{"correct": 10, "total": 10}'::jsonb);
select public.delete_my_account();
reset role;

select is((select count(*)::int from auth.users where id = 'a0000000-0000-4000-8000-00000000000a'), 0, 'caller is deleted');
select is((select count(*)::int from public.profiles where id = 'a0000000-0000-4000-8000-00000000000a'), 0, 'profile cascades');
select is((select count(*)::int from public.lesson_progress), 0, 'progress cascades');
select is((select count(*)::int from public.wallet_ledger), 0, 'wallet cascades');
select is((select count(*)::int from public.daily_activity), 0, 'tape cascades');
select is((select count(*)::int from auth.users where id = 'b0000000-0000-4000-8000-00000000000b'), 1, 'other users are untouched');

-- a guest (no session) cannot call it, nor can anon
set local role anon;
select throws_ok('select public.delete_my_account()', '42501', null, 'anon cannot execute');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '', true);
select throws_ok('select public.delete_my_account()', '28000', 'not authenticated', 'no session is refused');

select * from finish();
rollback;
