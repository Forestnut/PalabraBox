-- User schema: profiles, enrollments, lesson progress, daily activity, Boxcoin ledger (RLS + complete_lesson RPC).
begin;
select no_plan();

-- ---------------------------------------------------------------- fixtures (as superuser)
insert into public.courses (id, slug, source_lang, target_lang, status) values
  ('10000000-0000-4000-8000-00000000000a', 'es-en', 'es', 'en', 'live'),
  ('10000000-0000-4000-8000-00000000000c', 'en-es', 'en', 'es', 'draft');
insert into public.units (id, course_id, slug, sort) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-00000000000a', 'greetings', 1),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-00000000000c', 'saludos', 1);
insert into public.lessons (id, unit_id, slug, sort) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'hello', 1),
  ('30000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000003', 'hola', 1);

insert into public.sentences (id, slug) values ('50000000-0000-4000-8000-000000000001', 'hello-there');
insert into public.sentence_texts (sentence_id, lang, text) values
  ('50000000-0000-4000-8000-000000000001', 'es', 'Hola'),
  ('50000000-0000-4000-8000-000000000001', 'en', 'Hello there');
insert into public.exercises (lesson_id, sort, type, sentence_id, payload)
  select '30000000-0000-4000-8000-000000000001', g, 'type_translation', '50000000-0000-4000-8000-000000000001',
         '{"direction": "source_to_target"}' from generate_series(1, 10) g;

-- the first-attempt answers of a run in which the first n exercises are answered correctly, the rest wrongly
create function pg_temp.run(n integer) returns jsonb language sql as $f$
  select jsonb_agg(jsonb_build_object('exercise_id', id, 'answer', case when sort <= n then 'hello there' else 'nope' end))
    from public.exercises where lesson_id = '30000000-0000-4000-8000-000000000001'
$f$;

insert into auth.users (id, is_anonymous) values
  ('a0000000-0000-4000-8000-00000000000a', true),
  ('b0000000-0000-4000-8000-00000000000b', false);

-- ---------------------------------------------------------------- trigger: profile per auth user
select is((select count(*)::int from public.profiles), 2, 'every auth user gets a profile');
select is((select ui_lang from public.profiles where id = 'a0000000-0000-4000-8000-00000000000a'), 'es', 'default ui_lang is es');
select is((select daily_goal from public.profiles where id = 'a0000000-0000-4000-8000-00000000000a'), 1, 'default daily goal');

-- ---------------------------------------------------------------- complete_lesson as user A
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-00000000000a', true);

select is(
  (public.complete_lesson('30000000-0000-4000-8000-000000000001', pg_temp.run(8)) ->> 'stamp'),
  'silver', '80% earns a silver stamp');
select is((select coins from (select coalesce(sum(delta), 0)::int as coins from public.wallet_ledger) w), 10, 'first completion pays 10 Boxcoins');
select is((select completions from public.lesson_progress), 1, 'completion counted');
select is((select lessons_done from public.daily_activity), 1, 'daily activity counted');

-- a repeat with the same stamp pays nothing; a better stamp pays the upgrade bonus
select is(
  (public.complete_lesson('30000000-0000-4000-8000-000000000001', pg_temp.run(8)) ->> 'coins_awarded')::int,
  0, 'repeat with same stamp pays nothing');
select is(
  (public.complete_lesson('30000000-0000-4000-8000-000000000001', pg_temp.run(10)) ->> 'stamp'),
  'gold', 'perfect run upgrades to gold');
select is((select coalesce(sum(delta), 0)::int from public.wallet_ledger), 15, 'stamp upgrade pays 5 more');
select is((select stamp::text from public.lesson_progress), 'gold', 'stamp never goes down');
select public.complete_lesson('30000000-0000-4000-8000-000000000001', pg_temp.run(1));
select is((select stamp::text from public.lesson_progress), 'gold', 'a worse run keeps the best stamp');
select is((select best_accuracy::numeric from public.lesson_progress), 1.0, 'best accuracy kept');
select is((select lessons_done from public.daily_activity), 4, 'every run counts for the day');

-- malformed or forged results are rejected
select throws_ok($$select public.complete_lesson('30000000-0000-4000-8000-000000000001', '{"correct": 10, "total": 10}')$$, '22023', null, 'the old claimed-results payload is rejected');
select throws_ok($$select public.complete_lesson('30000000-0000-4000-8000-000000000001', '[{"exercise_id": "00000000-0000-4000-8000-0000000000ee", "answer": "x"}]')$$, '22023', null, 'answer for an exercise outside the lesson rejected');
select throws_ok($$select public.complete_lesson('30000000-0000-4000-8000-000000000001', '[{"exercise_id": "nope", "answer": "x"}]')$$, '22023', null, 'bad exercise id rejected');
select throws_ok($$select public.complete_lesson('30000000-0000-4000-8000-000000000001', '[{"exercise_id": "a"}]')$$, '22023', null, 'answer without text rejected');
select throws_ok(
  $$select public.complete_lesson('30000000-0000-4000-8000-000000000001',
      (select jsonb_build_array(a, a) from (select jsonb_build_object('exercise_id', id, 'answer', 'hello there') a from public.exercises limit 1) q))$$,
  '22023', null, 'the same exercise cannot be answered twice');
select throws_ok($$select public.complete_lesson('30000000-0000-4000-8000-000000000003', '[]')$$, 'P0002', null, 'lesson of a draft course is not completable');
select throws_ok($$select public.complete_lesson('00000000-0000-4000-8000-0000000000ff', '[]')$$, 'P0002', null, 'unknown lesson rejected');

-- clients cannot write the protected tables directly
select throws_ok($$insert into public.wallet_ledger (user_id, delta, reason) values ('a0000000-0000-4000-8000-00000000000a', 1000, 'cheat')$$, '42501', null, 'no direct ledger insert');
select throws_ok($$update public.lesson_progress set completions = 99$$, '42501', null, 'no direct progress update');
select throws_ok($$update public.profiles set id = gen_random_uuid()$$, '42501', null, 'profile id is not updatable');
select lives_ok($$update public.profiles set display_name = 'Ana', daily_goal = 3$$, 'own profile fields are updatable');
select throws_ok($$update public.profiles set daily_goal = 0$$, '23514', null, 'daily goal must be 1..10');

-- ---------------------------------------------------------------- isolation: user B sees nothing of A
select set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-00000000000b', true);
select is((select count(*)::int from public.lesson_progress), 0, 'B sees no progress of A');
select is((select count(*)::int from public.wallet_ledger), 0, 'B sees no ledger of A');
select is((select count(*)::int from public.daily_activity), 0, 'B sees no activity of A');
select is((select count(*)::int from public.profiles), 1, 'B sees only own profile');
update public.profiles set display_name = 'hacked' where id = 'a0000000-0000-4000-8000-00000000000a';
select is((select display_name from public.profiles), null, 'B cannot rename A (and own name untouched)');

-- enrollments: own rows only, visible courses only
insert into public.enrollments (user_id, course_id) values ('b0000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-00000000000a');
select is((select count(*)::int from public.enrollments), 1, 'B enrols in a live course');
select throws_ok($$insert into public.enrollments (user_id, course_id) values ('a0000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-00000000000a')$$, '42501', null, 'cannot enrol someone else');
select throws_ok($$insert into public.enrollments (user_id, course_id) values ('b0000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-00000000000c')$$, '42501', null, 'cannot enrol in a draft course');

-- anon (not signed in) role: nothing
reset role;
set local role anon;
select throws_ok($$select * from public.profiles$$, '42501', null, 'anon role has no access to profiles');
select throws_ok($$select public.complete_lesson('30000000-0000-4000-8000-000000000001', '[]')$$, '42501', null, 'anon role cannot call complete_lesson');

select * from finish();
rollback;
