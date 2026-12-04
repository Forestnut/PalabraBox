-- Owner test tools that follow the linear path: complete through a lesson, undo from a lesson.
begin;
select no_plan();

insert into public.courses (id, slug, source_lang, target_lang, status) values
  ('10000000-0000-4000-8000-00000000000a', 'es-en', 'es', 'en', 'live');
insert into public.units (id, course_id, slug, sort) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-00000000000a', 'u1', 1),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-00000000000a', 'u2', 2);
insert into public.lessons (id, unit_id, slug, sort) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'l1', 1),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', 'l2', 2),
  ('30000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000002', 'l3', 1),
  ('30000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000002', 'l4', 2);
insert into auth.users (id, is_anonymous) values
  ('a0000000-0000-4000-8000-00000000000a', false),
  ('b0000000-0000-4000-8000-00000000000b', false);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-00000000000a', true);
select throws_ok($$select public.admin_complete_through('30000000-0000-4000-8000-000000000003')$$, '42501', null, 'complete through needs the flag');
select throws_ok($$select public.admin_undo_from('30000000-0000-4000-8000-000000000003')$$, '42501', null, 'undo from needs the flag');
select throws_ok($$select * from public.pb_path_order('30000000-0000-4000-8000-000000000003')$$, '42501', null, 'the path helper is not callable by users');

reset role;
update public.profiles set role = 'admin' where id = 'b0000000-0000-4000-8000-00000000000b';
set local role authenticated;
select set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-00000000000b', true);

select is(public.admin_complete_through('30000000-0000-4000-8000-000000000003'), 3, 'completing lesson 3 completes 1, 2 and 3 in one call');
select is((select count(*)::int from public.lesson_progress), 3, 'three lessons are done');
select ok(not exists (select 1 from public.lesson_progress where lesson_id = '30000000-0000-4000-8000-000000000004'), 'lesson 4 stays open');
select is(public.admin_complete_through('30000000-0000-4000-8000-000000000003'), 0, 'repeating it completes nothing new');
select is((select coalesce(sum(delta), 0)::int from public.wallet_ledger), 30, 'coins behave like real runs');

select is(public.admin_undo_from('30000000-0000-4000-8000-000000000002'), 2, 'undoing lesson 2 takes back 2 and 3');
select is((select array_agg(lesson_id::text) from public.lesson_progress), array['30000000-0000-4000-8000-000000000001'], 'only lesson 1 is left');
select is((select coalesce(sum(delta), 0)::int from public.wallet_ledger), 10, 'and the coins of the undone lessons are gone');

select public.admin_complete_through('30000000-0000-4000-8000-000000000004');
select is(public.admin_undo_from('30000000-0000-4000-8000-000000000001'), 4, 'undoing the first lesson takes back everything');
select is((select count(*)::int from public.lesson_progress), 0, 'nothing is done');

select * from finish();
rollback;
