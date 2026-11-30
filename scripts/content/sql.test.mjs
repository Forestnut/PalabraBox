import { describe, expect, it } from 'vitest'
import { contentId } from './ids.mjs'
import { buildSyncSql } from './sql.mjs'

const content = () => ({
  lexemes: [
    {
      slug: 'please',
      pos: 'interjection',
      cefr: 'A1',
      tags: ['polite-marker'],
      illustration: 'none',
      file: 'l.json',
      forms: { en: [{ lemma: 'please', ipa: '/pliːz/' }], es: [{ lemma: 'por favor' }] },
    },
    {
      slug: 'dog',
      pos: 'noun',
      cefr: 'A1',
      tags: ['animal'],
      illustration: 'dog',
      frequency_rank: 5,
      file: 'l.json',
      forms: {
        en: [{ lemma: "dog's friend" }],
        es: [{ lemma: 'perro', gender: 'm', article: 'el', plural: 'perros' }],
      },
    },
  ],
  sentences: [
    {
      slug: 'yes-please',
      cefr: 'A1',
      tags: [],
      lexemes: ['please'],
      file: 's.json',
      texts: {
        en: [{ text: 'Yes, please.', variants: ['Yes please.'] }],
        es: [{ text: 'Sí, por favor.', variants: [] }],
      },
    },
  ],
  courses: [
    {
      slug: 'es-en',
      source_lang: 'es',
      target_lang: 'en',
      source_dialect: 'es-ES',
      target_dialect: 'en-GB',
      status: 'beta',
      title: { es: 'Inglés' },
      file: 'c.json',
      units: [
        {
          slug: 'greetings',
          cefr: 'A1',
          sort: 1,
          title: { es: 'Saludos' },
          file: 'u.json',
          lessons: [
            {
              slug: 'hello',
              kind: 'learn',
              sort: 1,
              title: { es: 'Hola' },
              introduces: ['please'],
              explanations: [
                {
                  kind: 'tip',
                  boxik_mood: 'happy',
                  sort: 1,
                  title: { es: 'Tip' },
                  body_md: { es: 'Di **please**.' },
                  examples: [],
                },
              ],
              exercises: [
                {
                  type: 'translate_choice',
                  sort: 1,
                  subject: 'please',
                  distractors: ['dog'],
                  payload: { direction: 'source_to_target' },
                  difficulty: 1,
                },
                {
                  type: 'fill_blank',
                  sort: 2,
                  sentence: 'yes-please',
                  subject: 'please',
                  distractors: [],
                  payload: { blank_token_index: 1 },
                  blank_slot: 'polite-marker',
                  difficulty: 1,
                },
              ],
            },
          ],
        },
      ],
    },
  ],
})

describe('buildSyncSql', () => {
  it('is deterministic', () => {
    expect(buildSyncSql(content())).toBe(buildSyncSql(content()))
  })

  it('wraps everything in one transaction that commits (or rolls back on dry run)', () => {
    const sql = buildSyncSql(content())
    expect(sql).toMatch(/^begin;/m)
    expect(sql.trimEnd()).toMatch(/commit;$/)
    expect(buildSyncSql(content(), { dryRun: true }).trimEnd()).toMatch(/rollback;$/)
  })

  it('uses deterministic UUIDs derived from slugs', () => {
    expect(buildSyncSql(content())).toContain(contentId('lexeme', 'please'))
    expect(buildSyncSql(content())).toContain(contentId('sentence', 'yes-please'))
  })

  it('escapes single quotes in text', () => {
    expect(buildSyncSql(content())).toContain("'dog''s friend'")
  })

  it('maps "none" illustrations and missing optional values to NULL', () => {
    const sql = buildSyncSql(content())
    expect(sql).toMatch(
      new RegExp(
        `'${contentId('lexeme', 'please')}', 'please', 'interjection', 'A1', array\\['polite-marker'\\]::text\\[\\], null, null\\)`,
      ),
    )
  })

  it('stores the blank answer with its own role and distractors as distractors', () => {
    const sql = buildSyncSql(content())
    const ex1 = contentId('exercise', 'es-en/greetings/hello#1')
    const ex2 = contentId('exercise', 'es-en/greetings/hello#2')
    expect(sql).toContain(`'${ex1}', '${contentId('lexeme', 'please')}', 'subject'`)
    expect(sql).toContain(`'${ex1}', '${contentId('lexeme', 'dog')}', 'distractor'`)
    expect(sql).toContain(`'${ex2}', '${contentId('lexeme', 'please')}', 'blank_answer'`)
  })

  it('serialises the exercise payload as jsonb and links the sentence', () => {
    const sql = buildSyncSql(content())
    expect(sql).toContain(`'{"blank_token_index":1}'::jsonb`)
    expect(sql).toContain(`'${contentId('sentence', 'yes-please')}'`)
  })

  it('never writes audio_path (managed outside the repository)', () => {
    expect(buildSyncSql(content())).not.toContain('audio_path')
  })

  it('only updates rows whose values changed', () => {
    expect(buildSyncSql(content())).toMatch(
      /on conflict \(id\) do update set[\s\S]*?where \([\s\S]*?\) is distinct from \(/,
    )
  })

  it('shifts only rows whose sort changes, before the upserts, so reordering never hits a unique violation', () => {
    const sql = buildSyncSql(content())
    expect(sql).toMatch(
      /update public\.units as t set sort = t\.sort \+ 1000000\s+from \(values[\s\S]*?where t\.id = v\.id and t\.sort <> v\.sort;/,
    )
    expect(sql.indexOf('set sort = t.sort + 1000000')).toBeLessThan(
      sql.indexOf('insert into public.units'),
    )
  })

  it('prunes rows that disappeared from the source before upserting, children before parents', () => {
    const sql = buildSyncSql(content())
    expect(sql).toContain('delete from public.exercises')
    expect(sql).toContain('delete from public.lexemes')
    expect(sql.indexOf('delete from public.exercises')).toBeLessThan(
      sql.indexOf('delete from public.lexemes'),
    )
    // a removed row must free its sort number before the survivors are renumbered
    expect(sql.indexOf('delete from public.units')).toBeLessThan(
      sql.indexOf('set sort = t.sort + 1000000'),
    )
    expect(sql.indexOf('delete from public.lexemes')).toBeLessThan(
      sql.indexOf('insert into public.lexemes'),
    )
    expect(buildSyncSql(content(), { prune: false })).not.toContain('delete from')
  })

  it('prunes everything of an emptied table', () => {
    const empty = { lexemes: [], sentences: [], courses: [] }
    expect(buildSyncSql(empty)).toMatch(/delete from public\.lexemes;/)
  })

  it('reports row counts before and after', () => {
    const sql = buildSyncSql(content())
    expect(sql).toContain("'before'")
    expect(sql).toContain("'after'")
    expect(buildSyncSql(content(), { report: false })).not.toContain("'before'")
  })
})
