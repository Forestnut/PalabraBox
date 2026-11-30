-- Schema v2: language-matrix (3x3) course structure + shared lexicon.
--
-- Additive only: the legacy tables (scenarios, words, questions, ...) are untouched and keep
-- serving the live app until the lesson engine switches over (ROADMAP.md, stage 3).
--
-- Model
--   languages -> courses (source x target) -> units -> lessons -> exercises
--   lexemes (language-neutral concept) -> lexeme_forms (per language/dialect) -> inflections
--   sentences -> sentence_texts (per language/dialect)
--   explanations (Boxik micro-lessons) are per lesson, translated per UI language.
-- UI titles live in typed *_translations tables (real foreign keys, no polymorphic ids).
-- Content rows get deterministic UUIDs from the content sync script; defaults are only a fallback.

-- ------------------------------------------------------------------ enums
create type public.course_status as enum ('draft', 'beta', 'live');
create type public.lesson_kind as enum ('learn', 'practice', 'review', 'checkpoint');
create type public.cefr_level as enum ('A1', 'A2', 'B1', 'B2');
create type public.part_of_speech as enum (
  'noun', 'verb', 'adjective', 'adverb', 'pronoun', 'determiner',
  'preposition', 'conjunction', 'interjection', 'numeral', 'phrase'
);
create type public.exercise_type as enum (
  'translate_choice', 'picture_choice', 'listen_choice', 'listen_type',
  'word_bank', 'type_translation', 'fill_blank', 'match_pairs',
  'gender_sort', 'conjugate', 'speak', 'dialogue'
);

-- ------------------------------------------------------------------ helpers
-- Structural contract of exercises.payload per exercise type. Content that varies by language
-- (prompts, answers) is NOT stored here: it comes from sentences / lexemes linked to the exercise.
create function public.exercise_payload_valid(p_type public.exercise_type, p_payload jsonb)
returns boolean
language sql
immutable
parallel safe
as $$
  select coalesce(
    case
      when p_payload is null or jsonb_typeof(p_payload) <> 'object' then false
      else case p_type
        when 'translate_choice' then p_payload ->> 'direction' in ('source_to_target', 'target_to_source')
        when 'type_translation' then p_payload ->> 'direction' in ('source_to_target', 'target_to_source')
        when 'word_bank' then jsonb_typeof(p_payload -> 'extra_tokens') = 'object'
        when 'fill_blank' then case
          when jsonb_typeof(p_payload -> 'blank_token_index') = 'number'
            then (p_payload ->> 'blank_token_index')::numeric >= 0
             and (p_payload ->> 'blank_token_index')::numeric = trunc((p_payload ->> 'blank_token_index')::numeric)
          else false end
        when 'match_pairs' then case
          when jsonb_typeof(p_payload -> 'pair_count') = 'number'
            then (p_payload ->> 'pair_count')::numeric between 3 and 6
             and (p_payload ->> 'pair_count')::numeric = trunc((p_payload ->> 'pair_count')::numeric)
          else false end
        when 'conjugate' then jsonb_typeof(p_payload -> 'features') = 'object'
        when 'dialogue' then case
          when jsonb_typeof(p_payload -> 'turns') = 'array' then jsonb_array_length(p_payload -> 'turns') >= 2
          else false end
        else true -- picture_choice, listen_choice, listen_type, gender_sort, speak
      end
    end,
    false
  )
$$;

-- Preference order for UI text: requested UI language, then the course's source language, then English.
create function public.lang_rank(p_lang text, p_ui_lang text, p_source_lang text)
returns integer
language sql
immutable
parallel safe
as $$
  select coalesce(array_position(array[p_ui_lang, p_source_lang, 'en'], p_lang), 99)
$$;

-- Dialect preference: exact match, then the dialect-neutral form, then anything else.
create function public.dialect_rank(p_dialect text, p_wanted text)
returns integer
language sql
immutable
parallel safe
as $$
  select case when p_dialect is not distinct from p_wanted and p_dialect is not null then 0
              when p_dialect is null then 1
              else 2 end
$$;

-- ------------------------------------------------------------------ languages
create table public.languages (
  code text primary key check (code ~ '^[a-z]{2,3}$'),
  english_name text not null,
  native_name text not null,
  is_ui_enabled boolean not null default false,
  is_target_enabled boolean not null default false
);
insert into public.languages (code, english_name, native_name, is_ui_enabled, is_target_enabled) values
  ('en', 'English', 'English', true, true),
  ('es', 'Spanish', 'Español', true, true),
  ('pl', 'Polish', 'Polski', true, true);

-- ------------------------------------------------------------------ course structure
create table public.courses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  source_lang text not null references public.languages (code),
  target_lang text not null references public.languages (code),
  source_dialect text check (source_dialect ~ '^[a-z]{2,3}-[A-Za-z0-9]{2,8}$'),
  target_dialect text check (target_dialect ~ '^[a-z]{2,3}-[A-Za-z0-9]{2,8}$'),
  status public.course_status not null default 'draft',
  created_at timestamptz not null default now(),
  constraint courses_langs_differ check (source_lang <> target_lang),
  constraint courses_pair_unique unique (source_lang, target_lang)
);
comment on table public.courses is 'One course per (source_lang, target_lang): the learner speaks source_lang and learns target_lang.';

create table public.course_translations (
  course_id uuid not null references public.courses (id) on delete cascade,
  lang text not null references public.languages (code),
  title text not null,
  description text,
  primary key (course_id, lang)
);

create table public.units (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  sort integer not null check (sort > 0),
  cefr public.cefr_level,
  icon_key text,
  constraint units_course_slug_unique unique (course_id, slug),
  constraint units_course_sort_unique unique (course_id, sort)
);

create table public.unit_translations (
  unit_id uuid not null references public.units (id) on delete cascade,
  lang text not null references public.languages (code),
  title text not null,
  description text,
  primary key (unit_id, lang)
);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  sort integer not null check (sort > 0),
  kind public.lesson_kind not null default 'practice',
  constraint lessons_unit_slug_unique unique (unit_id, slug),
  constraint lessons_unit_sort_unique unique (unit_id, sort)
);

create table public.lesson_translations (
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  lang text not null references public.languages (code),
  title text not null,
  primary key (lesson_id, lang)
);

-- ------------------------------------------------------------------ lexicon
create table public.lexemes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+([-_][a-z0-9]+)*$'),
  pos public.part_of_speech not null,
  cefr public.cefr_level,
  concept_tags text[] not null default '{}',
  frequency_rank integer check (frequency_rank > 0),
  illustration_key text
);
create index lexemes_concept_tags_idx on public.lexemes using gin (concept_tags);
comment on table public.lexemes is 'Language-neutral concept (e.g. "dog"); words in each language live in lexeme_forms.';

create table public.lexeme_forms (
  id uuid primary key default gen_random_uuid(),
  lexeme_id uuid not null references public.lexemes (id) on delete cascade,
  lang text not null references public.languages (code),
  dialect text check (dialect ~ '^[a-z]{2,3}-[A-Za-z0-9]{2,8}$'),
  lemma text not null check (length(btrim(lemma)) > 0),
  gender text check (gender in ('m', 'f', 'n')),
  article text,
  plural text,
  ipa text,
  audio_path text,
  register text check (register in ('neutral', 'informal', 'formal')),
  note text,
  constraint lexeme_forms_unique unique nulls not distinct (lexeme_id, lang, dialect)
);
create index lexeme_forms_lang_lemma_idx on public.lexeme_forms (lang, lemma);

create table public.inflections (
  id uuid primary key default gen_random_uuid(),
  lexeme_form_id uuid not null references public.lexeme_forms (id) on delete cascade,
  features jsonb not null check (jsonb_typeof(features) = 'object'),
  text text not null,
  constraint inflections_unique unique (lexeme_form_id, features)
);

create table public.sentences (
  id uuid primary key default gen_random_uuid(),
  slug text unique check (slug ~ '^[a-z0-9]+([-_][a-z0-9]+)*$'),
  cefr public.cefr_level,
  tags text[] not null default '{}'
);

create table public.sentence_texts (
  id uuid primary key default gen_random_uuid(),
  sentence_id uuid not null references public.sentences (id) on delete cascade,
  lang text not null references public.languages (code),
  dialect text check (dialect ~ '^[a-z]{2,3}-[A-Za-z0-9]{2,8}$'),
  text text not null check (length(btrim(text)) > 0),
  audio_path text,
  accepted_variants text[] not null default '{}',
  constraint sentence_texts_unique unique nulls not distinct (sentence_id, lang, dialect)
);

create table public.sentence_lexemes (
  sentence_id uuid not null references public.sentences (id) on delete cascade,
  lexeme_id uuid not null references public.lexemes (id) on delete cascade,
  primary key (sentence_id, lexeme_id)
);
create index sentence_lexemes_lexeme_idx on public.sentence_lexemes (lexeme_id);

-- Typical learner mistakes: used to pick contextual distractors (never random words).
create table public.confusables (
  id uuid primary key default gen_random_uuid(),
  lang text not null references public.languages (code),
  form_a uuid not null references public.lexeme_forms (id) on delete cascade,
  form_b uuid not null references public.lexeme_forms (id) on delete cascade,
  reason text not null check (reason in ('gender', 'false_friend', 'ser_estar', 'spelling', 'pronunciation', 'other')),
  constraint confusables_distinct check (form_a <> form_b)
);
create unique index confusables_pair_idx on public.confusables (least(form_a, form_b), greatest(form_a, form_b));
create index confusables_form_a_idx on public.confusables (form_a);
create index confusables_form_b_idx on public.confusables (form_b);

-- ------------------------------------------------------------------ teaching content
create table public.explanations (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  sort integer not null check (sort > 0),
  kind text not null check (kind in ('tip', 'rule', 'culture', 'pronunciation')),
  boxik_mood text not null default 'happy'
    check (boxik_mood in ('happy', 'thinking', 'cheering', 'sad', 'sleeping', 'surprised', 'proud')),
  constraint explanations_lesson_sort_unique unique (lesson_id, sort)
);

create table public.explanation_translations (
  explanation_id uuid not null references public.explanations (id) on delete cascade,
  ui_lang text not null references public.languages (code),
  title text not null,
  body_md text not null,
  examples jsonb not null default '[]' check (jsonb_typeof(examples) = 'array'),
  primary key (explanation_id, ui_lang)
);

create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  sort integer not null check (sort > 0),
  type public.exercise_type not null,
  sentence_id uuid references public.sentences (id) on delete set null,
  payload jsonb not null default '{}',
  difficulty smallint not null default 1 check (difficulty between 1 and 5),
  constraint exercises_lesson_sort_unique unique (lesson_id, sort),
  constraint exercises_payload_valid check (public.exercise_payload_valid(type, payload))
);
create index exercises_sentence_idx on public.exercises (sentence_id) where sentence_id is not null;

create table public.exercise_lexemes (
  exercise_id uuid not null references public.exercises (id) on delete cascade,
  lexeme_id uuid not null references public.lexemes (id) on delete restrict,
  role text not null check (role in ('subject', 'distractor', 'blank_answer')),
  primary key (exercise_id, lexeme_id)
);
create index exercise_lexemes_lexeme_idx on public.exercise_lexemes (lexeme_id);

-- ------------------------------------------------------------------ row level security
-- Course tree: a row is readable only when its course is beta/live (visibility cascades through
-- the policy subqueries, each of which is itself subject to RLS).
-- Lexicon: shared linguistic data, readable by everyone. Writes: service_role only (bypasses RLS).
alter table public.languages enable row level security;
alter table public.courses enable row level security;
alter table public.course_translations enable row level security;
alter table public.units enable row level security;
alter table public.unit_translations enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_translations enable row level security;
alter table public.lexemes enable row level security;
alter table public.lexeme_forms enable row level security;
alter table public.inflections enable row level security;
alter table public.sentences enable row level security;
alter table public.sentence_texts enable row level security;
alter table public.sentence_lexemes enable row level security;
alter table public.confusables enable row level security;
alter table public.explanations enable row level security;
alter table public.explanation_translations enable row level security;
alter table public.exercises enable row level security;
alter table public.exercise_lexemes enable row level security;

create policy languages_read on public.languages for select to anon, authenticated using (true);
create policy lexemes_read on public.lexemes for select to anon, authenticated using (true);
create policy lexeme_forms_read on public.lexeme_forms for select to anon, authenticated using (true);
create policy inflections_read on public.inflections for select to anon, authenticated using (true);
create policy sentences_read on public.sentences for select to anon, authenticated using (true);
create policy sentence_texts_read on public.sentence_texts for select to anon, authenticated using (true);
create policy sentence_lexemes_read on public.sentence_lexemes for select to anon, authenticated using (true);
create policy confusables_read on public.confusables for select to anon, authenticated using (true);

create policy courses_read on public.courses for select to anon, authenticated
  using (status in ('beta', 'live'));
create policy course_translations_read on public.course_translations for select to anon, authenticated
  using (exists (select 1 from public.courses c where c.id = course_id));
create policy units_read on public.units for select to anon, authenticated
  using (exists (select 1 from public.courses c where c.id = course_id));
create policy unit_translations_read on public.unit_translations for select to anon, authenticated
  using (exists (select 1 from public.units u where u.id = unit_id));
create policy lessons_read on public.lessons for select to anon, authenticated
  using (exists (select 1 from public.units u where u.id = unit_id));
create policy lesson_translations_read on public.lesson_translations for select to anon, authenticated
  using (exists (select 1 from public.lessons l where l.id = lesson_id));
create policy explanations_read on public.explanations for select to anon, authenticated
  using (exists (select 1 from public.lessons l where l.id = lesson_id));
create policy explanation_translations_read on public.explanation_translations for select to anon, authenticated
  using (exists (select 1 from public.explanations e where e.id = explanation_id));
create policy exercises_read on public.exercises for select to anon, authenticated
  using (exists (select 1 from public.lessons l where l.id = lesson_id));
create policy exercise_lexemes_read on public.exercise_lexemes for select to anon, authenticated
  using (exists (select 1 from public.exercises x where x.id = exercise_id));

-- Explicit privileges: read-only for clients, regardless of the platform's default grants.
grant select on
  public.languages, public.courses, public.course_translations, public.units, public.unit_translations,
  public.lessons, public.lesson_translations, public.lexemes, public.lexeme_forms, public.inflections,
  public.sentences, public.sentence_texts, public.sentence_lexemes, public.confusables,
  public.explanations, public.explanation_translations, public.exercises, public.exercise_lexemes
  to anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on
  public.languages, public.courses, public.course_translations, public.units, public.unit_translations,
  public.lessons, public.lesson_translations, public.lexemes, public.lexeme_forms, public.inflections,
  public.sentences, public.sentence_texts, public.sentence_lexemes, public.confusables,
  public.explanations, public.explanation_translations, public.exercises, public.exercise_lexemes
  from anon, authenticated;

-- ------------------------------------------------------------------ client RPCs
-- One round trip per screen. SECURITY INVOKER: RLS decides what the caller may see, so a draft
-- course or lesson simply yields NULL.

create function public.get_course_tree(p_course_id uuid, p_ui_lang text)
returns jsonb
language sql
stable
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'id', c.id,
    'slug', c.slug,
    'source_lang', c.source_lang,
    'target_lang', c.target_lang,
    'source_dialect', c.source_dialect,
    'target_dialect', c.target_dialect,
    'status', c.status,
    'title', ct.title,
    'description', ct.description,
    'units', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', u.id, 'slug', u.slug, 'sort', u.sort, 'cefr', u.cefr, 'icon_key', u.icon_key,
          'title', ut.title, 'description', ut.description,
          'lessons', coalesce((
            select jsonb_agg(
              jsonb_build_object('id', l.id, 'slug', l.slug, 'sort', l.sort, 'kind', l.kind, 'title', lt.title)
              order by l.sort)
            from public.lessons l
            left join lateral (
              select x.title from public.lesson_translations x
              where x.lesson_id = l.id
              order by public.lang_rank(x.lang, p_ui_lang, c.source_lang) limit 1
            ) lt on true
            where l.unit_id = u.id
          ), '[]'::jsonb)
        ) order by u.sort)
      from public.units u
      left join lateral (
        select x.title, x.description from public.unit_translations x
        where x.unit_id = u.id
        order by public.lang_rank(x.lang, p_ui_lang, c.source_lang) limit 1
      ) ut on true
      where u.course_id = c.id
    ), '[]'::jsonb)
  )
  from public.courses c
  left join lateral (
    select x.title, x.description from public.course_translations x
    where x.course_id = c.id
    order by public.lang_rank(x.lang, p_ui_lang, c.source_lang) limit 1
  ) ct on true
  where c.id = p_course_id
$$;

create function public.get_lesson(p_lesson_id uuid, p_ui_lang text)
returns jsonb
language sql
stable
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'id', l.id,
    'slug', l.slug,
    'kind', l.kind,
    'unit_id', u.id,
    'title', lt.title,
    'course', jsonb_build_object(
      'id', c.id, 'slug', c.slug,
      'source_lang', c.source_lang, 'target_lang', c.target_lang,
      'source_dialect', c.source_dialect, 'target_dialect', c.target_dialect
    ),
    'explanations', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', e.id, 'sort', e.sort, 'kind', e.kind, 'boxik_mood', e.boxik_mood,
          'title', et.title, 'body_md', et.body_md, 'examples', et.examples
        ) order by e.sort)
      from public.explanations e
      join lateral (
        select x.title, x.body_md, x.examples from public.explanation_translations x
        where x.explanation_id = e.id
        order by public.lang_rank(x.ui_lang, p_ui_lang, c.source_lang) limit 1
      ) et on true
      where e.lesson_id = l.id
    ), '[]'::jsonb),
    'exercises', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', x.id, 'sort', x.sort, 'type', x.type, 'difficulty', x.difficulty, 'payload', x.payload,
          'sentence', (
            select jsonb_build_object(
              'id', s.id, 'cefr', s.cefr,
              'texts', coalesce((
                select jsonb_object_agg(t.lang, jsonb_build_object(
                  'text', t.text, 'audio_path', t.audio_path,
                  'accepted_variants', to_jsonb(t.accepted_variants), 'dialect', t.dialect))
                from (
                  select distinct on (st.lang) st.*
                  from public.sentence_texts st
                  where st.sentence_id = s.id and st.lang in (c.source_lang, c.target_lang)
                  order by st.lang, public.dialect_rank(st.dialect,
                    case when st.lang = c.source_lang then c.source_dialect else c.target_dialect end)
                ) t
              ), '{}'::jsonb))
            from public.sentences s where s.id = x.sentence_id
          ),
          'lexemes', coalesce((
            select jsonb_agg(
              jsonb_build_object(
                'id', lx.id, 'slug', lx.slug, 'pos', lx.pos, 'cefr', lx.cefr,
                'illustration_key', lx.illustration_key, 'role', el.role,
                'forms', coalesce((
                  select jsonb_object_agg(f.lang, jsonb_build_object(
                    'lemma', f.lemma, 'article', f.article, 'gender', f.gender, 'plural', f.plural,
                    'ipa', f.ipa, 'audio_path', f.audio_path, 'dialect', f.dialect))
                  from (
                    select distinct on (lf.lang) lf.*
                    from public.lexeme_forms lf
                    where lf.lexeme_id = lx.id and lf.lang in (c.source_lang, c.target_lang)
                    order by lf.lang, public.dialect_rank(lf.dialect,
                      case when lf.lang = c.source_lang then c.source_dialect else c.target_dialect end)
                  ) f
                ), '{}'::jsonb)
              )
              order by case el.role when 'subject' then 0 when 'blank_answer' then 1 else 2 end, lx.slug)
            from public.exercise_lexemes el
            join public.lexemes lx on lx.id = el.lexeme_id
            where el.exercise_id = x.id
          ), '[]'::jsonb)
        ) order by x.sort)
      from public.exercises x
      where x.lesson_id = l.id
    ), '[]'::jsonb)
  )
  from public.lessons l
  join public.units u on u.id = l.unit_id
  join public.courses c on c.id = u.course_id
  left join lateral (
    select x.title from public.lesson_translations x
    where x.lesson_id = l.id
    order by public.lang_rank(x.lang, p_ui_lang, c.source_lang) limit 1
  ) lt on true
  where l.id = p_lesson_id
$$;

revoke all on function public.get_course_tree(uuid, text) from public;
revoke all on function public.get_lesson(uuid, text) from public;
grant execute on function public.get_course_tree(uuid, text) to anon, authenticated;
grant execute on function public.get_lesson(uuid, text) to anon, authenticated;
