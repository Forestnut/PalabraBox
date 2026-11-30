import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadContent, parseContent } from './schema.mjs'

const lexeme = (over = {}) => ({
  slug: 'hello',
  pos: 'interjection',
  cefr: 'A1',
  tags: ['greeting'],
  illustration: 'none',
  forms: { en: [{ lemma: 'hello' }], es: [{ lemma: 'hola' }] },
  ...over,
})

const raw = (over = {}) => ({
  lexicon: [{ file: 'lexicon/a.json', data: [lexeme()] }],
  sentences: [],
  courses: [],
  ...over,
})

describe('parseContent', () => {
  it('accepts a minimal valid content set and numbers units, lessons and exercises by position', () => {
    const { content, errors } = parseContent(
      raw({
        courses: [
          {
            dir: 'es-en',
            course: {
              file: 'courses/es-en/course.json',
              data: {
                slug: 'es-en',
                source_lang: 'es',
                target_lang: 'en',
                source_dialect: 'es-ES',
                target_dialect: 'en-GB',
                status: 'beta',
                title: { es: 'Inglés para hispanohablantes' },
              },
            },
            units: [
              {
                file: 'courses/es-en/units/01-a.json',
                data: {
                  slug: 'greetings',
                  cefr: 'A1',
                  title: { es: 'Saludos' },
                  lessons: [
                    {
                      slug: 'hello',
                      kind: 'learn',
                      title: { es: 'Hola' },
                      introduces: ['hello'],
                      explanations: [],
                      exercises: [
                        {
                          type: 'translate_choice',
                          subject: 'hello',
                          distractors: [],
                          payload: { direction: 'source_to_target' },
                        },
                        {
                          type: 'translate_choice',
                          subject: 'hello',
                          distractors: [],
                          payload: { direction: 'target_to_source' },
                        },
                      ],
                    },
                  ],
                },
              },
            ],
          },
        ],
      }),
    )
    expect(errors).toEqual([])
    const lesson = content.courses[0].units[0].lessons[0]
    expect(content.courses[0].units[0].sort).toBe(1)
    expect(lesson.sort).toBe(1)
    expect(lesson.exercises.map((e) => e.sort)).toEqual([1, 2])
  })

  it('reports the file and path of an invalid slug', () => {
    const { errors } = parseContent(
      raw({ lexicon: [{ file: 'lexicon/a.json', data: [lexeme({ slug: 'Bad Slug' })] }] }),
    )
    expect(errors[0]).toContain('lexicon/a.json')
    expect(errors[0]).toContain('slug')
  })

  it('rejects an unknown language key in forms', () => {
    const { errors } = parseContent(
      raw({
        lexicon: [{ file: 'lexicon/a.json', data: [lexeme({ forms: { xx: [{ lemma: 'a' }] } })] }],
      }),
    )
    expect(errors.length).toBeGreaterThan(0)
  })

  it('rejects unknown properties (typos must not pass silently)', () => {
    const { errors } = parseContent(
      raw({ lexicon: [{ file: 'lexicon/a.json', data: [lexeme({ gendre: 'm' })] }] }),
    )
    expect(errors.length).toBeGreaterThan(0)
  })

  it('rejects duplicate lexeme slugs across files', () => {
    const { errors } = parseContent(
      raw({
        lexicon: [
          { file: 'lexicon/a.json', data: [lexeme()] },
          { file: 'lexicon/b.json', data: [lexeme()] },
        ],
      }),
    )
    expect(errors.join('\n')).toMatch(/duplicate lexeme slug "hello"/)
  })
})

describe('loadContent', () => {
  it('reads the directory tree and orders units by file name', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pb-content-'))
    const write = (rel, data) => {
      const file = path.join(root, rel)
      fs.mkdirSync(path.dirname(file), { recursive: true })
      fs.writeFileSync(file, JSON.stringify(data))
    }
    write('lexicon/a.json', [lexeme()])
    write('courses/es-en/course.json', {
      slug: 'es-en',
      source_lang: 'es',
      target_lang: 'en',
      status: 'draft',
      title: { es: 'Inglés' },
    })
    const unit = (slug) => ({ slug, cefr: 'A1', title: { es: slug }, lessons: [] })
    write('courses/es-en/units/02-second.json', unit('second'))
    write('courses/es-en/units/01-first.json', unit('first'))
    const { content, errors } = loadContent(root)
    expect(errors).toEqual([])
    expect(content.courses[0].units.map((u) => [u.slug, u.sort])).toEqual([
      ['first', 1],
      ['second', 2],
    ])
  })

  it('reports invalid JSON with the file name', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pb-content-'))
    fs.mkdirSync(path.join(root, 'lexicon'), { recursive: true })
    fs.writeFileSync(path.join(root, 'lexicon/broken.json'), '{ not json')
    const { errors } = loadContent(root)
    expect(errors[0]).toContain('broken.json')
  })
})
