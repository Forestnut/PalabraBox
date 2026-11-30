-- Schema v2: row level security (course visibility) and the client RPCs.
begin;
select no_plan();

-- ---------------------------------------------------------------- fixtures (as superuser)
-- A = live es->en, B = beta pl->en, C = draft en->es (must stay hidden from clients)
insert into public.courses (id, slug, source_lang, target_lang, source_dialect, target_dialect, status) values
  ('10000000-0000-4000-8000-00000000000a', 'es-en', 'es', 'en', 'es-ES', 'en-GB', 'live'),
  ('10000000-0000-4000-8000-00000000000b', 'pl-en', 'pl', 'en', null, 'en-GB', 'beta'),
  ('10000000-0000-4000-8000-00000000000c', 'en-es', 'en', 'es', null, 'es-ES', 'draft');
insert into public.course_translations (course_id, lang, title, description) values
  ('10000000-0000-4000-8000-00000000000a', 'es', 'Inglés para hispanohablantes', null),
  ('10000000-0000-4000-8000-00000000000a', 'en', 'English for Spanish speakers', null);

insert into public.units (id, course_id, slug, sort, cefr) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-00000000000a', 'greetings', 1, 'A1'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-00000000000a', 'to-be', 2, 'A1'),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-00000000000c', 'saludos', 1, 'A1');
insert into public.unit_translations (unit_id, lang, title) values
  ('20000000-0000-4000-8000-000000000001', 'es', 'Saludos'),
  ('20000000-0000-4000-8000-000000000001', 'en', 'Greetings'),
  ('20000000-0000-4000-8000-000000000002', 'en', 'Fallback unit');

insert into public.lessons (id, unit_id, slug, sort, kind) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'hello', 1, 'learn'),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', 'bye', 2, 'practice'),
  ('30000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000003', 'hola', 1, 'learn');
insert into public.lesson_translations (lesson_id, lang, title) values
  ('30000000-0000-4000-8000-000000000001', 'es', 'Hola'),
  ('30000000-0000-4000-8000-000000000001', 'en', 'Hello');

insert into public.lexemes (id, slug, pos, cefr) values
  ('40000000-0000-4000-8000-000000000001', 'dog', 'noun', 'A1'),
  ('40000000-0000-4000-8000-000000000002', 'cat', 'noun', 'A1'),
  ('40000000-0000-4000-8000-000000000003', 'sidewalk', 'noun', 'A2');
insert into public.lexeme_forms (lexeme_id, lang, dialect, lemma, gender, article) values
  ('40000000-0000-4000-8000-000000000001', 'es', null, 'perro', 'm', 'el'),
  ('40000000-0000-4000-8000-000000000001', 'en', null, 'dog', null, null),
  ('40000000-0000-4000-8000-000000000002', 'es', null, 'gato', 'm', 'el'),
  ('40000000-0000-4000-8000-000000000002', 'en', null, 'cat', null, null),
  ('40000000-0000-4000-8000-000000000003', 'es', null, 'acera', 'f', 'la'),
  ('40000000-0000-4000-8000-000000000003', 'en', 'en-US', 'sidewalk', null, null),
  ('40000000-0000-4000-8000-000000000003', 'en', 'en-GB', 'pavement', null, null);

insert into public.sentences (id, cefr) values ('60000000-0000-4000-8000-000000000001', 'A1');
insert into public.sentence_texts (sentence_id, lang, text, accepted_variants) values
  ('60000000-0000-4000-8000-000000000001', 'es', 'El perro es grande.', '{}'),
  ('60000000-0000-4000-8000-000000000001', 'en', 'The dog is big.', array['The dog is large.']);

insert into public.explanations (id, lesson_id, sort, kind, boxik_mood) values
  ('70000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 1, 'tip', 'happy');
insert into public.explanation_translations (explanation_id, ui_lang, title, body_md) values
  ('70000000-0000-4000-8000-000000000001', 'es', 'Saluda', 'Di **hello**.');

insert into public.exercises (id, lesson_id, sort, type, sentence_id, payload) values
  ('50000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 1, 'translate_choice', null, '{"direction": "source_to_target"}'),
  ('50000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 2, 'type_translation', '60000000-0000-4000-8000-000000000001', '{"direction": "source_to_target"}'),
  ('50000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', 3, 'picture_choice', null, '{}'),
  ('50000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000003', 1, 'picture_choice', null, '{}');
insert into public.exercise_lexemes (exercise_id, lexeme_id, role) values
  ('50000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', 'distractor'),
  ('50000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'subject'),
  ('50000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000003', 'subject');

-- ---------------------------------------------------------------- RLS is on everywhere
select is(
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  0::bigint,
  'every public table has row level security enabled'
);

-- ---------------------------------------------------------------- as an anonymous client
set local role anon;

select results_eq(
  'select slug from public.courses order by slug',
  array['es-en', 'pl-en'],
  'anon sees live and beta courses, not drafts'
);
select is((select count(*) from public.units where slug = 'saludos'), 0::bigint, 'units of a draft course are hidden');
select is((select count(*) from public.lessons where slug = 'hola'), 0::bigint, 'lessons of a draft course are hidden');
select is(
  (select count(*) from public.exercises where id = '50000000-0000-4000-8000-000000000004'),
  0::bigint,
  'exercises of a draft course are hidden'
);
select is((select count(*) from public.exercises), 3::bigint, 'exercises of visible courses are readable');
select is((select count(*) from public.lexemes), 3::bigint, 'the shared lexicon is publicly readable');
select throws_ok(
  $$insert into public.courses (slug, source_lang, target_lang) values ('hack', 'en', 'es')$$,
  '42501', null, 'anon cannot write content'
);

-- ---------------------------------------------------------------- get_course_tree
select is(public.get_course_tree('10000000-0000-4000-8000-00000000000a', 'es')->>'title',
  'Inglés para hispanohablantes', 'course title in the requested UI language');
select is(public.get_course_tree('10000000-0000-4000-8000-00000000000a', 'pl')->>'title',
  'Inglés para hispanohablantes', 'missing UI language falls back to the source language');
select is(jsonb_array_length(public.get_course_tree('10000000-0000-4000-8000-00000000000a', 'es')->'units'),
  2, 'course tree lists its units');
select is(public.get_course_tree('10000000-0000-4000-8000-00000000000a', 'es')->'units'->0->>'title',
  'Saludos', 'unit title in the requested UI language');
select is(public.get_course_tree('10000000-0000-4000-8000-00000000000a', 'es')->'units'->1->>'title',
  'Fallback unit', 'unit title falls back to English when source language has none');
select is(jsonb_array_length(public.get_course_tree('10000000-0000-4000-8000-00000000000a', 'es')->'units'->0->'lessons'),
  2, 'unit lists its lessons');
select is(public.get_course_tree('10000000-0000-4000-8000-00000000000a', 'es')->'units'->0->'lessons'->1->>'slug',
  'bye', 'lessons are ordered by sort');
select isnt(public.get_course_tree('10000000-0000-4000-8000-00000000000b', 'en'), null::jsonb, 'beta course is readable');
select is(public.get_course_tree('10000000-0000-4000-8000-00000000000c', 'en'), null::jsonb, 'draft course returns null');

-- ---------------------------------------------------------------- get_lesson
select is(public.get_lesson('30000000-0000-4000-8000-000000000001', 'es')->>'title', 'Hola', 'lesson title in UI language');
select is(public.get_lesson('30000000-0000-4000-8000-000000000001', 'es')#>>'{course,target_lang}', 'en', 'lesson carries its course languages');
select is(public.get_lesson('30000000-0000-4000-8000-000000000001', 'es')#>>'{explanations,0,body_md}', 'Di **hello**.', 'explanation body is returned');
select is(public.get_lesson('30000000-0000-4000-8000-000000000001', 'es')#>>'{explanations,0,boxik_mood}', 'happy', 'explanation carries the Boxik mood');
select is(jsonb_array_length(public.get_lesson('30000000-0000-4000-8000-000000000001', 'es')->'exercises'), 3, 'all exercises are returned');
select is(public.get_lesson('30000000-0000-4000-8000-000000000001', 'es')#>>'{exercises,0,type}', 'translate_choice', 'exercises are ordered by sort');
select is(public.get_lesson('30000000-0000-4000-8000-000000000001', 'es')#>>'{exercises,0,lexemes,0,role}', 'subject', 'subject lexeme comes before distractors');
select is(public.get_lesson('30000000-0000-4000-8000-000000000001', 'es')#>>'{exercises,0,lexemes,0,forms,es,lemma}', 'perro', 'source-language form');
select is(public.get_lesson('30000000-0000-4000-8000-000000000001', 'es')#>>'{exercises,0,lexemes,0,forms,en,lemma}', 'dog', 'target-language form');
select is(public.get_lesson('30000000-0000-4000-8000-000000000001', 'es')#>>'{exercises,0,lexemes,0,forms,es,article}', 'el', 'grammatical article is returned');
select is(public.get_lesson('30000000-0000-4000-8000-000000000001', 'es')#>>'{exercises,2,lexemes,0,forms,en,lemma}', 'pavement', 'target dialect form (en-GB) wins over en-US');
select is(public.get_lesson('30000000-0000-4000-8000-000000000001', 'es')#>>'{exercises,1,sentence,texts,en,text}', 'The dog is big.', 'sentence target text');
select is(public.get_lesson('30000000-0000-4000-8000-000000000001', 'es')#>>'{exercises,1,sentence,texts,en,accepted_variants,0}', 'The dog is large.', 'accepted variants are returned');
select is(public.get_lesson('30000000-0000-4000-8000-000000000003', 'en'), null::jsonb, 'lesson of a draft course returns null');
select is(public.get_lesson('30000000-0000-4000-8000-0000000000ff', 'en'), null::jsonb, 'unknown lesson returns null');

reset role;
select * from finish();
rollback;
