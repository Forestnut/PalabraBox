-- Server-side answer verification (complete_lesson), the text grading helpers, guest import and the admin tools.
begin;
select no_plan();

-- ---------------------------------------------------------------- text helpers
select is(public.pb_answer_key('  Hello,   THERE! '), 'hello there', 'key: lowercase words, punctuation dropped');
select is(public.pb_answer_key('I’m not'), 'i''m not', 'key: typographic apostrophe made plain');
select is(public.pb_answer_key('¿Estás en casa?'), 'estás en casa', 'key: Spanish punctuation and accents');
select is(public.pb_answer_key('Zażółć gęślą'), 'zażółć gęślą', 'key: Polish letters are words');
select is(public.pb_answer_key('well-known co-op'), 'well-known co-op', 'key: inner hyphen kept');
select is(public.pb_answer_key('...'), '', 'key: nothing but punctuation');
select is(public.pb_strip_accents('estás señor ça'), 'estas senor ca', 'accents stripped');
select is(public.pb_strip_accents('łódź'), 'łodz', 'ł has no decomposition, ó and ź do');
select ok(public.pb_within_one_edit('hello', 'hallo'), 'one replacement');
select ok(public.pb_within_one_edit('hello', 'helo'), 'one deletion');
select ok(public.pb_within_one_edit('hello', 'helloo'), 'one insertion');
select ok(not public.pb_within_one_edit('hello', 'hxllx'), 'two replacements are too many');
select ok(not public.pb_within_one_edit('hello', 'hel'), 'two deletions are too many');
select is(public.pb_grade_text('Hello there!', array['Hello there']), 'correct', 'grade: exact');
select is(public.pb_grade_text('esta', array['está']), 'accent', 'grade: missing accent');
select is(public.pb_grade_text('Helo there', array['Hello there']), 'typo', 'grade: one-letter slip in a long answer');
select is(public.pb_grade_text('yez', array['yes']), 'wrong', 'grade: short answers allow no slip');
select is(public.pb_grade_text('', array['yes']), 'wrong', 'grade: empty');
select is(public.pb_grade_text('I am fine', array['I am well', 'I am fine']), 'correct', 'grade: accepted variant');

-- ---------------------------------------------------------------- fixtures
insert into public.courses (id, slug, source_lang, target_lang, status) values
  ('10000000-0000-4000-8000-00000000000a', 'es-en', 'es', 'en', 'live');
insert into public.units (id, course_id, slug, sort) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-00000000000a', 'u1', 1);
insert into public.lessons (id, unit_id, slug, sort) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'l1', 1),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', 'l2', 2),
  ('30000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', 'unplayable', 3);
insert into public.lexemes (id, slug, pos) values
  ('60000000-0000-4000-8000-000000000001', 'cat', 'noun'),
  ('60000000-0000-4000-8000-000000000002', 'dog', 'noun'),
  ('60000000-0000-4000-8000-000000000003', 'cow', 'noun'),
  ('60000000-0000-4000-8000-000000000004', 'hen', 'noun');
insert into public.sentences (id, slug) values
  ('50000000-0000-4000-8000-000000000001', 'hello-there'),
  ('50000000-0000-4000-8000-000000000002', 'are-you-ok');
insert into public.sentence_texts (sentence_id, lang, text, accepted_variants) values
  ('50000000-0000-4000-8000-000000000001', 'es', 'Hola', '{}'),
  ('50000000-0000-4000-8000-000000000001', 'en', 'Hello there', '{"Hi there"}'),
  ('50000000-0000-4000-8000-000000000002', 'es', '¿Estás bien?', '{}'),
  ('50000000-0000-4000-8000-000000000002', 'en', 'Are you OK', '{}');

-- lesson 1: one exercise of each gradable kind
insert into public.exercises (id, lesson_id, sort, type, sentence_id, payload) values
  ('70000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 1, 'translate_choice', null, '{"direction": "source_to_target"}'),
  ('70000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 2, 'listen_choice', null, '{}'),
  ('70000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', 3, 'fill_blank', '50000000-0000-4000-8000-000000000001', '{"blank_token_index": 0}'),
  ('70000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000001', 4, 'word_bank', '50000000-0000-4000-8000-000000000001', '{"extra_tokens": {}}'),
  ('70000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000001', 5, 'type_translation', '50000000-0000-4000-8000-000000000001', '{"direction": "source_to_target"}'),
  ('70000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000001', 6, 'type_translation', '50000000-0000-4000-8000-000000000002', '{"direction": "target_to_source"}'),
  ('70000000-0000-4000-8000-000000000007', '30000000-0000-4000-8000-000000000001', 7, 'listen_type', '50000000-0000-4000-8000-000000000001', '{}'),
  ('70000000-0000-4000-8000-000000000008', '30000000-0000-4000-8000-000000000001', 8, 'match_pairs', null, '{"pair_count": 4}');
insert into public.exercise_lexemes (exercise_id, lexeme_id, role) values
  ('70000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', 'subject'),
  ('70000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000002', 'distractor'),
  ('70000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000003', 'subject'),
  ('70000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000004', 'distractor'),
  ('70000000-0000-4000-8000-000000000003', '60000000-0000-4000-8000-000000000002', 'blank_answer'),
  ('70000000-0000-4000-8000-000000000003', '60000000-0000-4000-8000-000000000001', 'distractor');
-- lesson 2: one exercise, lesson 3: nothing playable
insert into public.exercises (id, lesson_id, sort, type, sentence_id, payload) values
  ('70000000-0000-4000-8000-000000000011', '30000000-0000-4000-8000-000000000002', 1, 'type_translation', '50000000-0000-4000-8000-000000000001', '{"direction": "source_to_target"}'),
  ('70000000-0000-4000-8000-000000000021', '30000000-0000-4000-8000-000000000003', 1, 'match_pairs', null, '{"pair_count": 4}');

insert into auth.users (id, is_anonymous) values
  ('a0000000-0000-4000-8000-00000000000a', false),
  ('b0000000-0000-4000-8000-00000000000b', false);

-- ---------------------------------------------------------------- grading each exercise kind
select ok(public.pb_grade_exercise('70000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001'), 'translate_choice: the subject lexeme is right');
select ok(not public.pb_grade_exercise('70000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000002'), 'translate_choice: a distractor is wrong');
select ok(public.pb_grade_exercise('70000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000003'), 'listen_choice: the subject lexeme is right');
select ok(public.pb_grade_exercise('70000000-0000-4000-8000-000000000003', '60000000-0000-4000-8000-000000000002'), 'fill_blank: the blank_answer lexeme is right');
select ok(not public.pb_grade_exercise('70000000-0000-4000-8000-000000000003', '60000000-0000-4000-8000-000000000001'), 'fill_blank: a distractor is wrong');
select ok(public.pb_grade_exercise('70000000-0000-4000-8000-000000000004', 'Hello there'), 'word_bank: the exact sentence');
select ok(public.pb_grade_exercise('70000000-0000-4000-8000-000000000004', 'hi there'), 'word_bank: an accepted variant');
select ok(not public.pb_grade_exercise('70000000-0000-4000-8000-000000000004', 'Helo there'), 'word_bank: a slip is not forgiven');
select ok(public.pb_grade_exercise('70000000-0000-4000-8000-000000000005', 'Helo there'), 'type_translation: a slip is forgiven');
select ok(not public.pb_grade_exercise('70000000-0000-4000-8000-000000000005', 'Goodbye'), 'type_translation: wrong text');
select ok(public.pb_grade_exercise('70000000-0000-4000-8000-000000000006', 'estas bien'), 'type_translation target_to_source: answered in the source language, accent forgiven');
select ok(not public.pb_grade_exercise('70000000-0000-4000-8000-000000000006', 'Are you OK'), 'type_translation target_to_source: the wrong language fails');
select ok(public.pb_grade_exercise('70000000-0000-4000-8000-000000000007', 'hello there'), 'listen_type: the sentence');
select ok(not public.pb_grade_exercise('70000000-0000-4000-8000-000000000007', 'hi there'), 'listen_type: variants are not accepted');
select ok(not public.pb_grade_exercise('70000000-0000-4000-8000-000000000008', 'x'), 'unplayable types never grade as correct');

-- ---------------------------------------------------------------- complete_lesson as user A
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-00000000000a', true);

create function pg_temp.answers(wrong boolean default false) returns jsonb language sql as $f$
  select jsonb_build_array(
    jsonb_build_object('exercise_id', '70000000-0000-4000-8000-000000000001', 'answer', '60000000-0000-4000-8000-000000000001'),
    jsonb_build_object('exercise_id', '70000000-0000-4000-8000-000000000002', 'answer', '60000000-0000-4000-8000-000000000003'),
    jsonb_build_object('exercise_id', '70000000-0000-4000-8000-000000000003', 'answer', '60000000-0000-4000-8000-000000000002'),
    jsonb_build_object('exercise_id', '70000000-0000-4000-8000-000000000004', 'answer', 'Hello there'),
    jsonb_build_object('exercise_id', '70000000-0000-4000-8000-000000000005', 'answer', 'hello there'),
    jsonb_build_object('exercise_id', '70000000-0000-4000-8000-000000000006', 'answer', case when wrong then 'nope' else 'estás bien' end),
    jsonb_build_object('exercise_id', '70000000-0000-4000-8000-000000000007', 'answer', 'Hello there'))
$f$;

select is((public.complete_lesson('30000000-0000-4000-8000-000000000001', pg_temp.answers()) ->> 'stamp'), 'gold', 'all 7 playable exercises right: gold');
select is((select coalesce(sum(delta), 0)::int from public.wallet_ledger), 10, 'first completion pays 10');

-- a forged perfect score without answers earns nothing new and cannot beat the real result
select is((public.complete_lesson('30000000-0000-4000-8000-000000000002', '[]') ->> 'stamp'), 'bronze', 'no answers = every exercise wrong (bronze)');
select is((select (best_accuracy)::numeric from public.lesson_progress where lesson_id = '30000000-0000-4000-8000-000000000002'), 0.0, 'accuracy 0 when nothing was answered');
select is((public.complete_lesson('30000000-0000-4000-8000-000000000001', pg_temp.answers(true)) ->> 'accuracy')::numeric, 0.857, 'one wrong of seven: 6/7');
select is((select stamp::text from public.lesson_progress where lesson_id = '30000000-0000-4000-8000-000000000001'), 'gold', 'a worse run keeps the best stamp');
select is((public.complete_lesson('30000000-0000-4000-8000-000000000001', pg_temp.answers(true)) ->> 'correct')::int, 6, 'the server reports how many it graded correct');
select is((public.complete_lesson('30000000-0000-4000-8000-000000000003', '[]') ->> 'accuracy')::numeric, 1.000, 'a lesson with nothing playable counts as perfect');
select throws_ok($$select public.complete_lesson('30000000-0000-4000-8000-000000000003', '[{"exercise_id": "70000000-0000-4000-8000-000000000021", "answer": "x"}]')$$, '22023', null, 'answers for unplayable exercises are rejected');
select throws_ok($$select public.complete_lesson('30000000-0000-4000-8000-000000000001', '[{"exercise_id": "70000000-0000-4000-8000-000000000011", "answer": "x"}]')$$, '22023', null, 'answers of another lesson are rejected');

-- ---------------------------------------------------------------- guest import: stamps, no coins
select is(public.import_guest_progress('[{"lesson_id": "30000000-0000-4000-8000-000000000002", "accuracy": 0.9}, {"lesson_id": "00000000-0000-4000-8000-0000000000ff", "accuracy": 1}]'), 1, 'only known lessons are imported');
select is((select stamp::text from public.lesson_progress where lesson_id = '30000000-0000-4000-8000-000000000002'), 'silver', 'import upgrades the stamp');
select is((select coalesce(sum(delta), 0)::int from public.wallet_ledger), 30, 'import pays no coins (30 = the three real first completions)');
select throws_ok($$select public.import_guest_progress('{"a": 1}')$$, '22023', null, 'import needs a list');

-- ---------------------------------------------------------------- admin tools: refused for ordinary users
select is(public.is_admin(), false, 'users are not admins by default');
select throws_ok($$select public.admin_complete_lesson('30000000-0000-4000-8000-000000000001')$$, '42501', null, 'admin_complete_lesson needs the flag');
select throws_ok($$select public.admin_complete_unit('20000000-0000-4000-8000-000000000001')$$, '42501', null, 'admin_complete_unit needs the flag');
select throws_ok($$select public.admin_reset_my_progress()$$, '42501', null, 'admin_reset_my_progress needs the flag');
select throws_ok($$select public.admin_undo_lesson('30000000-0000-4000-8000-000000000001')$$, '42501', null, 'admin_undo_lesson needs the flag');
select throws_ok($$select public.admin_undo_unit('20000000-0000-4000-8000-000000000001')$$, '42501', null, 'admin_undo_unit needs the flag');
select throws_ok($$update public.profiles set role = 'admin'$$, '42501', null, 'a user cannot make themselves admin');

-- ---------------------------------------------------------------- admin tools: with the flag (set by the owner)
reset role;
update public.profiles set role = 'admin' where id = 'b0000000-0000-4000-8000-00000000000b';
set local role authenticated;
select set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-00000000000b', true);

select is(public.is_admin(), true, 'the flagged user is an admin');
select is((public.admin_complete_lesson('30000000-0000-4000-8000-000000000001') ->> 'stamp'), 'gold', 'admin lesson shortcut records a gold stamp');
select is(public.admin_complete_unit('20000000-0000-4000-8000-000000000001'), 3, 'admin unit shortcut completes every lesson');
select is((select count(*)::int from public.lesson_progress), 3, 'all three lessons are done');
select is((select coalesce(sum(delta), 0)::int from public.wallet_ledger), 30, 'coins behave like a real run');
select public.admin_undo_lesson('30000000-0000-4000-8000-000000000001');
select is((select count(*)::int from public.lesson_progress), 2, 'undo takes one lesson back');
select is((select coalesce(sum(delta), 0)::int from public.wallet_ledger), 20, 'and the coins it paid');
select is(public.admin_undo_unit('20000000-0000-4000-8000-000000000001'), 2, 'undo unit reports the lessons it took back');
select is((select count(*)::int from public.wallet_ledger), 0, 'a unit undo leaves no coins');
select public.admin_complete_unit('20000000-0000-4000-8000-000000000001');
select public.admin_reset_my_progress();
select is((select count(*)::int from public.lesson_progress), 0, 'reset clears progress');
select is((select count(*)::int from public.wallet_ledger), 0, 'reset clears coins');

-- other users are unaffected by the admin's actions
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-00000000000a', true);
select is((select count(*)::int from public.lesson_progress), 3, 'A keeps their progress');

-- anon: nothing
reset role;
set local role anon;
select throws_ok($$select public.admin_complete_unit('20000000-0000-4000-8000-000000000001')$$, '42501', null, 'anon cannot call admin functions');
select throws_ok($$select public.import_guest_progress('[]')$$, '42501', null, 'anon cannot import');

select * from finish();
rollback;
