-- complete_lesson with a run id: a replayed report returns the first verdict and counts nothing twice.
begin;
select no_plan();

insert into public.courses (id, slug, source_lang, target_lang, status) values
  ('10000000-0000-4000-8000-00000000000a', 'es-en', 'es', 'en', 'live');
insert into public.units (id, course_id, slug, sort) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-00000000000a', 'u1', 1);
insert into public.lessons (id, unit_id, slug, sort) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'l1', 1);
insert into public.sentences (id, slug) values ('50000000-0000-4000-8000-000000000001', 'hello-there');
insert into public.sentence_texts (sentence_id, lang, text, accepted_variants) values
  ('50000000-0000-4000-8000-000000000001', 'es', 'Hola', '{}'),
  ('50000000-0000-4000-8000-000000000001', 'en', 'Hello there', '{}');
insert into public.exercises (id, lesson_id, sort, type, sentence_id, payload) values
  ('70000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 1, 'type_translation', '50000000-0000-4000-8000-000000000001', '{"direction": "source_to_target"}');
insert into auth.users (id, is_anonymous) values
  ('a0000000-0000-4000-8000-00000000000a', false),
  ('b0000000-0000-4000-8000-00000000000b', false);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-00000000000a', true);

create function pg_temp.good() returns jsonb language sql as $f$
  select '[{"exercise_id": "70000000-0000-4000-8000-000000000001", "answer": "hello there"}]'::jsonb
$f$;

select is((public.complete_lesson('30000000-0000-4000-8000-000000000001', pg_temp.good(), '11111111-1111-4111-8111-111111111111') ->> 'coins_awarded')::int, 10, 'first report with a run id pays');
select is((select completions from public.lesson_progress), 1, 'one completion recorded');

select is((public.complete_lesson('30000000-0000-4000-8000-000000000001', pg_temp.good(), '11111111-1111-4111-8111-111111111111') ->> 'coins_awarded')::int, 10, 'a replay returns the original verdict');
select is((select completions from public.lesson_progress), 1, 'the replay does not count a second completion');
select is((select sum(lessons_done)::int from public.daily_activity), 1, 'nor a second daily activity');
select is((select count(*)::int from public.wallet_ledger), 1, 'nor a second payout');

select is((public.complete_lesson('30000000-0000-4000-8000-000000000001', pg_temp.good(), '22222222-2222-4222-8222-222222222222') ->> 'coins_awarded')::int, 0, 'a different run id is a new run');
select is((select completions from public.lesson_progress), 2, 'which counts as a completion');

select is((public.complete_lesson('30000000-0000-4000-8000-000000000001', pg_temp.good()) ->> 'coins_awarded')::int, 0, 'an older client without a run id still works');
select is((select completions from public.lesson_progress), 3, 'and counts normally');

-- a run id belongs to its user: the same id from another user is a separate run
select set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-00000000000b', true);
select is((public.complete_lesson('30000000-0000-4000-8000-000000000001', pg_temp.good(), '11111111-1111-4111-8111-111111111111') ->> 'coins_awarded')::int, 10, 'another user with the same run id is not deduplicated');

-- bookkeeping is invisible and untouchable for clients
select throws_ok($$select * from public.lesson_report_runs$$, '42501', null, 'clients cannot read the run table');
select throws_ok($$delete from public.lesson_report_runs$$, '42501', null, 'clients cannot change the run table');

select * from finish();
rollback;
