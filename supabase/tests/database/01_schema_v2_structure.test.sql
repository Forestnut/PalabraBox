-- Schema v2 (3x3 language matrix): structure, constraints, cascades, indexes.
begin;
select no_plan();

-- ---------------------------------------------------------------- tables & enums
select has_table('public', t, format('table %s exists', t))
from unnest(array[
  'languages', 'courses', 'course_translations', 'units', 'unit_translations',
  'lessons', 'lesson_translations', 'lexemes', 'lexeme_forms', 'inflections',
  'sentences', 'sentence_texts', 'sentence_lexemes', 'explanations',
  'explanation_translations', 'exercises', 'exercise_lexemes', 'confusables'
]) as t;

select enum_has_labels(
  'public', 'exercise_type',
  array[
    'translate_choice', 'picture_choice', 'listen_choice', 'listen_type',
    'word_bank', 'type_translation', 'fill_blank', 'match_pairs',
    'gender_sort', 'conjugate', 'speak', 'dialogue'
  ],
  'exercise_type lists all 12 exercise types'
);
select enum_has_labels('public', 'course_status', array['draft', 'beta', 'live'], 'course_status');

select results_eq(
  'select code from public.languages order by code',
  array['en', 'es', 'pl'],
  'the 3x3 matrix languages are seeded'
);

-- ---------------------------------------------------------------- fixtures
insert into public.courses (id, slug, source_lang, target_lang, source_dialect, target_dialect, status)
values ('10000000-0000-4000-8000-000000000001', 'es-en', 'es', 'en', 'es-ES', 'en-GB', 'live');
insert into public.units (id, course_id, slug, sort, cefr)
values ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'greetings', 1, 'A1');
insert into public.lessons (id, unit_id, slug, sort, kind)
values ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'hello', 1, 'learn');
insert into public.lexemes (id, slug, pos, cefr)
values ('40000000-0000-4000-8000-000000000001', 'dog', 'noun', 'A1'),
       ('40000000-0000-4000-8000-000000000002', 'cat', 'noun', 'A1');
insert into public.lexeme_forms (lexeme_id, lang, dialect, lemma)
values ('40000000-0000-4000-8000-000000000001', 'en', null, 'dog');

-- ---------------------------------------------------------------- constraints
select throws_ok(
  $$insert into public.courses (slug, source_lang, target_lang) values ('x', 'en', 'en')$$,
  '23514', null, 'a course cannot teach a language from itself'
);
select throws_ok(
  $$insert into public.courses (slug, source_lang, target_lang) values ('dup', 'es', 'en')$$,
  '23505', null, 'one course per (source, target) pair'
);
select throws_ok(
  $$insert into public.courses (slug, source_lang, target_lang) values ('y', 'en', 'xx')$$,
  '23503', null, 'course languages must exist in languages'
);
select throws_ok(
  $$insert into public.units (course_id, slug, sort) values ('10000000-0000-4000-8000-000000000001', 'other', 1)$$,
  '23505', null, 'unit sort is unique within a course'
);
select throws_ok(
  $$insert into public.lexeme_forms (lexeme_id, lang, dialect, lemma)
    values ('40000000-0000-4000-8000-000000000001', 'en', null, 'doggo')$$,
  '23505', null, 'at most one dialect-neutral form per lexeme and language'
);
select lives_ok(
  $$insert into public.lexeme_forms (lexeme_id, lang, dialect, lemma)
    values ('40000000-0000-4000-8000-000000000001', 'en', 'en-US', 'dog')$$,
  'a dialect-specific form can coexist with the neutral one'
);
select throws_ok(
  $$insert into public.exercises (lesson_id, sort, type, payload)
    values ('30000000-0000-4000-8000-000000000001', 1, 'translate_choice', '{}')$$,
  '23514', null, 'exercise payload is validated against its type'
);
select lives_ok(
  $$insert into public.exercises (id, lesson_id, sort, type, payload)
    values ('50000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 1,
            'translate_choice', '{"direction": "source_to_target"}')$$,
  'a valid exercise is accepted'
);
select lives_ok(
  $$insert into public.exercise_lexemes (exercise_id, lexeme_id, role)
    values ('50000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'subject')$$,
  'a subject lexeme can be linked to an exercise'
);
select throws_ok(
  $$insert into public.exercise_lexemes (exercise_id, lexeme_id, role)
    values ('50000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', 'bogus')$$,
  '23514', null, 'exercise lexeme role is constrained'
);
select throws_ok(
  $$insert into public.confusables (lang, form_a, form_b, reason)
    select 'en', id, id, 'false_friend' from public.lexeme_forms limit 1$$,
  '23514', null, 'a form cannot be confusable with itself'
);
select lives_ok(
  $$insert into public.confusables (lang, form_a, form_b, reason)
    select 'en', a.id, b.id, 'false_friend'
    from public.lexeme_forms a, public.lexeme_forms b
    where a.dialect is null and b.dialect = 'en-US'$$,
  'a confusable pair is accepted'
);
select throws_ok(
  $$insert into public.confusables (lang, form_a, form_b, reason)
    select 'en', b.id, a.id, 'false_friend'
    from public.lexeme_forms a, public.lexeme_forms b
    where a.dialect is null and b.dialect = 'en-US'$$,
  '23505', null, 'a confusable pair is unique regardless of order'
);

-- ---------------------------------------------------------------- payload validator
select is(public.exercise_payload_valid('picture_choice', '{}'), true, 'picture_choice needs no payload');
select is(public.exercise_payload_valid('word_bank', '{"extra_tokens": {"en": ["a"]}}'), true, 'word_bank with extra tokens');
select is(public.exercise_payload_valid('word_bank', '{}'), false, 'word_bank requires extra_tokens');
select is(public.exercise_payload_valid('fill_blank', '{"blank_token_index": 2}'), true, 'fill_blank with blank index');
select is(public.exercise_payload_valid('fill_blank', '{"blank_token_index": -1}'), false, 'fill_blank rejects negative index');
select is(public.exercise_payload_valid('match_pairs', '{"pair_count": 4}'), true, 'match_pairs accepts a whole pair count');
select is(public.exercise_payload_valid('match_pairs', '{"pair_count": 3.5}'), false, 'match_pairs rejects a fractional pair count');
select is(public.exercise_payload_valid('match_pairs', '{"pair_count": 7}'), false, 'match_pairs rejects a pair count above 6');
select is(public.exercise_payload_valid('dialogue', '{"turns": [{"speaker": "a"}]}'), false, 'dialogue needs at least two turns');
select is(public.exercise_payload_valid('picture_choice', '[]'), false, 'payload must be a JSON object');

-- ---------------------------------------------------------------- indexes
select is_empty(
  $$select c.conrelid::regclass::text as tbl, c.conname
    from pg_constraint c
    where c.contype = 'f'
      and c.connamespace = 'public'::regnamespace
      and c.confrelid <> 'public.languages'::regclass -- tiny, never-deleted lookup table
      and not exists (
        select 1 from pg_index i
        where i.indrelid = c.conrelid and i.indkey[0] = c.conkey[1]
      )$$,
  'every foreign key column is the leading column of some index'
);
select ok(
  exists (select 1 from pg_indexes where schemaname = 'public' and tablename = 'lexemes'
          and indexdef ilike '%using gin%concept_tags%'),
  'lexemes.concept_tags has a GIN index'
);
select ok(
  exists (select 1 from pg_indexes where schemaname = 'public' and tablename = 'lexeme_forms'
          and indexdef ilike '%(lang, lemma)%'),
  'lexeme_forms is searchable by (lang, lemma)'
);

-- ---------------------------------------------------------------- cascades
select is((select count(*) from public.exercise_lexemes), 1::bigint, 'precondition: one exercise link exists');
delete from public.courses where id = '10000000-0000-4000-8000-000000000001';
select is((select count(*) from public.units), 0::bigint, 'deleting a course removes its units');
select is((select count(*) from public.exercises), 0::bigint, 'deleting a course removes its exercises');
select is((select count(*) from public.exercise_lexemes), 0::bigint, 'deleting a course removes exercise links');
select is((select count(*) from public.lexemes), 2::bigint, 'lexicon is shared and survives course deletion');

select * from finish();
rollback;
