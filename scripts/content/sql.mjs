// Turns parsed content (schema.mjs) into ONE idempotent SQL script that makes the database content
// tables equal to the repository: upserts (only rows whose values changed) + prune of rows that
// disappeared from the source.
//
//   - ids are deterministic (ids.mjs) => re-running on unchanged content changes nothing
//   - never writes audio_path (managed outside the repository)
//   - existing sort numbers are shifted first, so reordering units/lessons/exercises never trips
//     the UNIQUE (parent, sort) constraints
//   - one transaction; `dryRun` ends with ROLLBACK, and the report shows row counts before/after
//
// Do not hand-edit generated SQL: change the content files and rebuild.

import { contentId } from './ids.mjs'

// ------------------------------------------------------------------ SQL literals
const text = (v) => `'${String(v).replace(/'/g, "''")}'`
const arr = (items) => ({
  sql: items.length ? `array[${items.map(text).join(', ')}]::text[]` : "'{}'::text[]",
})
const json = (v) => ({ sql: `${text(JSON.stringify(v))}::jsonb` })

function lit(v) {
  if (v === null || v === undefined) return 'null'
  if (typeof v === 'number') return String(v)
  if (typeof v === 'object' && 'sql' in v) return v.sql
  return text(v)
}
const row = (cells) => `(${cells.map(lit).join(', ')})`

// ------------------------------------------------------------------ table specs
/** key: columns identifying a row (conflict target); keyTypes: SQL types of those (for prune). */
const T = {
  lexemes: {
    cols: ['id', 'slug', 'pos', 'cefr', 'concept_tags', 'frequency_rank', 'illustration_key'],
    key: ['id'],
  },
  lexeme_forms: {
    cols: [
      'id',
      'lexeme_id',
      'lang',
      'dialect',
      'lemma',
      'gender',
      'article',
      'plural',
      'ipa',
      'register',
      'note',
    ],
    key: ['id'],
  },
  sentences: { cols: ['id', 'slug', 'cefr', 'tags'], key: ['id'] },
  sentence_texts: {
    cols: ['id', 'sentence_id', 'lang', 'dialect', 'text', 'accepted_variants'],
    key: ['id'],
  },
  sentence_lexemes: {
    cols: ['sentence_id', 'lexeme_id'],
    key: ['sentence_id', 'lexeme_id'],
    keyTypes: ['uuid', 'uuid'],
  },
  courses: {
    cols: [
      'id',
      'slug',
      'source_lang',
      'target_lang',
      'source_dialect',
      'target_dialect',
      'status',
    ],
    key: ['id'],
  },
  course_translations: {
    cols: ['course_id', 'lang', 'title', 'description'],
    key: ['course_id', 'lang'],
    keyTypes: ['uuid', 'text'],
  },
  units: { cols: ['id', 'course_id', 'slug', 'sort', 'cefr', 'icon_key'], key: ['id'] },
  unit_translations: {
    cols: ['unit_id', 'lang', 'title', 'description'],
    key: ['unit_id', 'lang'],
    keyTypes: ['uuid', 'text'],
  },
  lessons: { cols: ['id', 'unit_id', 'slug', 'sort', 'kind'], key: ['id'] },
  lesson_translations: {
    cols: ['lesson_id', 'lang', 'title'],
    key: ['lesson_id', 'lang'],
    keyTypes: ['uuid', 'text'],
  },
  explanations: { cols: ['id', 'lesson_id', 'sort', 'kind', 'boxik_mood'], key: ['id'] },
  explanation_translations: {
    cols: ['explanation_id', 'ui_lang', 'title', 'body_md', 'examples'],
    key: ['explanation_id', 'ui_lang'],
    keyTypes: ['uuid', 'text'],
  },
  exercises: {
    cols: ['id', 'lesson_id', 'sort', 'type', 'sentence_id', 'payload', 'difficulty'],
    key: ['id'],
  },
  exercise_lexemes: {
    cols: ['exercise_id', 'lexeme_id', 'role'],
    key: ['exercise_id', 'lexeme_id'],
    keyTypes: ['uuid', 'uuid'],
  },
}

/** Parents before children (upserts); reversed for prune. */
const UPSERT_ORDER = [
  'lexemes',
  'lexeme_forms',
  'sentences',
  'sentence_texts',
  'sentence_lexemes',
  'courses',
  'course_translations',
  'units',
  'unit_translations',
  'lessons',
  'lesson_translations',
  'explanations',
  'explanation_translations',
  'exercises',
  'exercise_lexemes',
]
const PRUNE_ORDER = [
  'exercise_lexemes',
  'exercises',
  'explanation_translations',
  'explanations',
  'lesson_translations',
  'lessons',
  'unit_translations',
  'units',
  'course_translations',
  'courses',
  'sentence_lexemes',
  'sentence_texts',
  'sentences',
  'lexeme_forms',
  'lexemes',
]
/** Offset used to park rows whose sort number changes (units/lessons/... are far below it). */
const SHIFT = 1000000

// ------------------------------------------------------------------ rows from content
function collectRows(content) {
  const rows = Object.fromEntries(Object.keys(T).map((t) => [t, []]))
  const id = contentId

  for (const lx of content.lexemes) {
    const lexemeId = id('lexeme', lx.slug)
    rows.lexemes.push([
      lexemeId,
      lx.slug,
      lx.pos,
      lx.cefr,
      arr(lx.tags),
      lx.frequency_rank ?? null,
      lx.illustration === 'none' ? null : lx.illustration,
    ])
    for (const [lang, forms] of Object.entries(lx.forms)) {
      for (const f of forms) {
        rows.lexeme_forms.push([
          id('lexeme_form', `${lx.slug}:${lang}:${f.dialect ?? ''}`),
          lexemeId,
          lang,
          f.dialect ?? null,
          f.lemma,
          f.gender ?? null,
          f.article ?? null,
          f.plural ?? null,
          f.ipa ?? null,
          f.register ?? null,
          f.note ?? null,
        ])
      }
    }
  }

  for (const s of content.sentences) {
    const sentenceId = id('sentence', s.slug)
    rows.sentences.push([sentenceId, s.slug, s.cefr, arr(s.tags)])
    for (const [lang, texts] of Object.entries(s.texts)) {
      for (const t of texts) {
        rows.sentence_texts.push([
          id('sentence_text', `${s.slug}:${lang}:${t.dialect ?? ''}`),
          sentenceId,
          lang,
          t.dialect ?? null,
          t.text,
          arr(t.variants),
        ])
      }
    }
    for (const slug of s.lexemes) rows.sentence_lexemes.push([sentenceId, id('lexeme', slug)])
  }

  for (const c of content.courses) {
    const courseId = id('course', c.slug)
    rows.courses.push([
      courseId,
      c.slug,
      c.source_lang,
      c.target_lang,
      c.source_dialect ?? null,
      c.target_dialect ?? null,
      c.status,
    ])
    for (const [lang, title] of Object.entries(c.title)) {
      rows.course_translations.push([courseId, lang, title, c.description?.[lang] ?? null])
    }
    for (const u of c.units) {
      const unitId = id('unit', `${c.slug}/${u.slug}`)
      rows.units.push([unitId, courseId, u.slug, u.sort, u.cefr, u.icon ?? null])
      for (const [lang, title] of Object.entries(u.title)) {
        rows.unit_translations.push([unitId, lang, title, u.description?.[lang] ?? null])
      }
      for (const l of u.lessons) {
        const path = `${c.slug}/${u.slug}/${l.slug}`
        const lessonId = id('lesson', path)
        rows.lessons.push([lessonId, unitId, l.slug, l.sort, l.kind])
        for (const [lang, title] of Object.entries(l.title))
          rows.lesson_translations.push([lessonId, lang, title])
        for (const e of l.explanations) {
          const explanationId = id('explanation', `${path}#${e.sort}`)
          rows.explanations.push([explanationId, lessonId, e.sort, e.kind, e.boxik_mood])
          for (const lang of Object.keys(e.title)) {
            if (!e.body_md[lang]) continue
            rows.explanation_translations.push([
              explanationId,
              lang,
              e.title[lang],
              e.body_md[lang],
              json(e.examples),
            ])
          }
        }
        for (const x of l.exercises) {
          const exerciseId = id('exercise', `${path}#${x.sort}`)
          rows.exercises.push([
            exerciseId,
            lessonId,
            x.sort,
            x.type,
            x.sentence ? id('sentence', x.sentence) : null,
            json(x.payload),
            x.difficulty,
          ])
          if (x.subject) {
            rows.exercise_lexemes.push([
              exerciseId,
              id('lexeme', x.subject),
              x.type === 'fill_blank' ? 'blank_answer' : 'subject',
            ])
          }
          for (const d of x.distractors)
            rows.exercise_lexemes.push([exerciseId, id('lexeme', d), 'distractor'])
        }
      }
    }
  }
  return rows
}

// ------------------------------------------------------------------ statements
function upsert(table, rows) {
  if (!rows.length) return null
  const { cols, key } = T[table]
  const updatable = cols.filter((c) => !key.includes(c))
  const head = `insert into public.${table} as t (${cols.join(', ')})\nvalues\n  ${rows.map(row).join(',\n  ')}\n`
  if (!updatable.length) return `${head}on conflict (${key.join(', ')}) do nothing;`
  const set = updatable.map((c) => `${c} = excluded.${c}`).join(', ')
  const before = updatable.map((c) => `t.${c}`).join(', ')
  const after = updatable.map((c) => `excluded.${c}`).join(', ')
  return `${head}on conflict (${key.join(', ')}) do update set ${set}\nwhere (${before}) is distinct from (${after});`
}

function prune(table, rows) {
  if (!rows.length) return `delete from public.${table};`
  const { key, keyTypes } = T[table]
  const keyIdx = key.map((k) => T[table].cols.indexOf(k))
  if (key.length === 1) {
    return `delete from public.${table} where id <> all (array[${rows.map((r) => text(r[keyIdx[0]])).join(', ')}]::uuid[]);`
  }
  const values = rows
    .map((r) => `(${keyIdx.map((i, n) => `${text(r[i])}::${keyTypes[n]}`).join(', ')})`)
    .join(', ')
  const names = key.map((_, n) => `k${n}`)
  const cond = key.map((k, n) => `k.${names[n]} = t.${k}`).join(' and ')
  return `delete from public.${table} t where not exists (\n  select 1 from (values ${values}) as k(${names.join(', ')}) where ${cond}\n);`
}

function counts(phase) {
  const parts = UPSERT_ORDER.map((t) => `select '${phase}', '${t}', count(*) from public.${t}`)
  return `insert into _pb_counts\n${parts.join('\nunion all\n')};`
}

/**
 * @param {{lexemes: object[], sentences: object[], courses: object[]}} content parsed (and linted) content
 * @param {{prune?: boolean, dryRun?: boolean, report?: boolean}} [options]
 */
export function buildSyncSql(
  content,
  { prune: doPrune = true, dryRun = false, report = true } = {},
) {
  const rows = collectRows(content)
  const out = [
    '-- Generated by scripts/content/sql.mjs — do not edit. Rebuild with `npm run content:build`.',
    'begin;',
  ]

  if (report) {
    out.push(
      'create temp table _pb_counts (phase text, tbl text, n bigint) on commit drop;',
      counts('before'),
    )
  }

  // 1. Prune first: a removed row must release its sort number before survivors are renumbered.
  if (doPrune) {
    out.push('-- prune rows that no longer exist in the content files')
    for (const table of PRUNE_ORDER) out.push(prune(table, rows[table]))
  }

  // 2. Move rows whose sort changes out of the way (the upserts below assign the final values),
  //    so swapping two units/lessons/exercises never violates UNIQUE (parent, sort).
  for (const table of ['units', 'lessons', 'explanations', 'exercises']) {
    const sortIdx = T[table].cols.indexOf('sort')
    if (!rows[table].length) continue
    const values = rows[table].map((r) => `(${text(r[0])}::uuid, ${r[sortIdx]})`).join(', ')
    out.push(
      `update public.${table} as t set sort = t.sort + ${SHIFT}\nfrom (values ${values}) as v(id, sort)\nwhere t.id = v.id and t.sort <> v.sort;`,
    )
  }

  // 3. Upsert (only rows whose values changed).
  for (const table of UPSERT_ORDER) {
    const stmt = upsert(table, rows[table])
    if (stmt) out.push(`-- ${table}`, stmt)
  }

  if (report) {
    out.push(
      counts('after'),
      "select tbl as \"table\", max(n) filter (where phase = 'before') as before, max(n) filter (where phase = 'after') as after\nfrom _pb_counts group by tbl order by tbl;",
    )
  }
  out.push(dryRun ? 'rollback;' : 'commit;')
  return `${out.join('\n')}\n`
}
