// Content model for the language-matrix pipeline (content/**/*.json).
//
//   content/lexicon/*.json            language-neutral lexemes with per-language forms
//   content/sentences/*.json          sentences with per-language texts
//   content/courses/<slug>/course.json
//   content/courses/<slug>/units/NN-name.json   units -> lessons -> explanations/exercises
//
// Order is positional: units are numbered by file name, lessons/exercises/explanations by their
// position in the array, so authors never maintain `sort` numbers by hand.

import fs from 'node:fs'
import path from 'node:path'
import { z } from 'zod'

export const LANGUAGES = ['en', 'es', 'pl']
export const POS = [
  'noun',
  'verb',
  'adjective',
  'adverb',
  'pronoun',
  'determiner',
  'preposition',
  'conjunction',
  'interjection',
  'numeral',
  'phrase',
]
export const CEFR = ['A1', 'A2', 'B1', 'B2']
export const EXERCISE_TYPES = [
  'translate_choice',
  'picture_choice',
  'listen_choice',
  'listen_type',
  'word_bank',
  'type_translation',
  'fill_blank',
  'match_pairs',
  'gender_sort',
  'conjugate',
  'speak',
  'dialogue',
]

const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/, 'lowercase letters, digits, "-" or "_"')
const dialect = z.string().regex(/^[a-z]{2,3}-[A-Za-z0-9]{2,8}$/, 'BCP-47 like "es-ES"')
const lang = z.enum(LANGUAGES)
/** Text per language; at least one language, only known language keys. */
const i18n = z
  .partialRecord(lang, z.string().min(1))
  .refine((v) => Object.keys(v).length > 0, 'needs at least one language')

const form = z
  .object({
    lemma: z.string().min(1),
    dialect: dialect.optional(),
    gender: z.enum(['m', 'f', 'n']).optional(),
    article: z.string().min(1).optional(),
    plural: z.string().min(1).optional(),
    ipa: z.string().min(1).optional(),
    register: z.enum(['neutral', 'informal', 'formal']).optional(),
    /** Learner-facing note; REQUIRED when two lexemes share a lemma (house/home -> casa). */
    note: z.string().min(1).optional(),
  })
  .strict()

const lexeme = z
  .object({
    slug,
    pos: z.enum(POS),
    cefr: z.enum(CEFR),
    tags: z.array(z.string().min(1)).default([]),
    frequency_rank: z.number().int().positive().optional(),
    /** Illustration asset key, or the literal "none" to opt out explicitly. */
    illustration: z.string().min(1),
    forms: z.partialRecord(lang, z.array(form).min(1)),
  })
  .strict()

const sentenceText = z
  .object({
    text: z.string().min(1),
    dialect: dialect.optional(),
    /** Other accepted translations (typed answers). */
    variants: z.array(z.string().min(1)).default([]),
  })
  .strict()

const sentence = z
  .object({
    slug,
    cefr: z.enum(CEFR),
    tags: z.array(z.string().min(1)).default([]),
    lexemes: z.array(slug).default([]),
    texts: z.partialRecord(lang, z.array(sentenceText).min(1)),
  })
  .strict()

const explanation = z
  .object({
    kind: z.enum(['tip', 'rule', 'culture', 'pronunciation']),
    boxik_mood: z
      .enum(['happy', 'thinking', 'cheering', 'sad', 'sleeping', 'surprised', 'proud'])
      .default('happy'),
    title: i18n,
    body_md: i18n,
    examples: z
      .array(z.object({ source: z.string().min(1), target: z.string().min(1) }).strict())
      .default([]),
  })
  .strict()

const exercise = z
  .object({
    type: z.enum(EXERCISE_TYPES),
    /** Sentence slug (sentence-based types). */
    sentence: slug.optional(),
    /** Lexeme the exercise is about; for fill_blank, the word that fills the blank. */
    subject: slug.optional(),
    distractors: z.array(slug).default([]),
    /** Semantic slot of a fill_blank: only the answer may carry this tag among the options. */
    blank_slot: z.string().min(1).optional(),
    payload: z.record(z.string(), z.unknown()).default({}),
    difficulty: z.number().int().min(1).max(5).default(1),
  })
  .strict()

const lesson = z
  .object({
    slug,
    kind: z.enum(['learn', 'practice', 'review', 'checkpoint']),
    title: i18n,
    /** Lexemes first taught here — distractors may only use lexemes introduced so far. */
    introduces: z.array(slug).default([]),
    explanations: z.array(explanation).default([]),
    exercises: z.array(exercise).default([]),
  })
  .strict()

const unit = z
  .object({
    slug,
    cefr: z.enum(CEFR),
    icon: z.string().min(1).optional(),
    title: i18n,
    description: i18n.optional(),
    lessons: z.array(lesson).default([]),
  })
  .strict()

const course = z
  .object({
    slug,
    source_lang: lang,
    target_lang: lang,
    source_dialect: dialect.optional(),
    target_dialect: dialect.optional(),
    status: z.enum(['draft', 'beta', 'live']),
    title: i18n,
    description: i18n.optional(),
  })
  .strict()
  .refine((c) => c.source_lang !== c.target_lang, 'source_lang and target_lang must differ')

function fmt(file, error) {
  return error.issues.map((i) => `${file}: ${i.path.join('.') || '(root)'}: ${i.message}`)
}

function parseWith(schema, file, data, errors) {
  const result = schema.safeParse(data)
  if (result.success) return result.data
  errors.push(...fmt(file, result.error))
  return null
}

/**
 * @param {{lexicon: {file:string,data:unknown}[], sentences: {file:string,data:unknown}[],
 *          courses: {dir:string, course:{file:string,data:unknown}, units:{file:string,data:unknown}[]}[]}} raw
 * @returns {{content: object, errors: string[]}}
 */
export function parseContent(raw) {
  const errors = []
  const lexemes = []
  const seenLexemes = new Map()
  for (const { file, data } of raw.lexicon) {
    for (const [i, item] of (Array.isArray(data) ? data : [data]).entries()) {
      const parsed = parseWith(lexeme, `${file}[${i}]`, item, errors)
      if (!parsed) continue
      if (seenLexemes.has(parsed.slug)) {
        errors.push(
          `${file}[${i}]: duplicate lexeme slug "${parsed.slug}" (also in ${seenLexemes.get(parsed.slug)})`,
        )
        continue
      }
      seenLexemes.set(parsed.slug, file)
      lexemes.push({ ...parsed, file })
    }
  }

  const sentences = []
  const seenSentences = new Map()
  for (const { file, data } of raw.sentences) {
    for (const [i, item] of (Array.isArray(data) ? data : [data]).entries()) {
      const parsed = parseWith(sentence, `${file}[${i}]`, item, errors)
      if (!parsed) continue
      if (seenSentences.has(parsed.slug)) {
        errors.push(
          `${file}[${i}]: duplicate sentence slug "${parsed.slug}" (also in ${seenSentences.get(parsed.slug)})`,
        )
        continue
      }
      seenSentences.set(parsed.slug, file)
      sentences.push({ ...parsed, file })
    }
  }

  const courses = []
  for (const entry of raw.courses) {
    const parsedCourse = parseWith(course, entry.course.file, entry.course.data, errors)
    if (!parsedCourse) continue
    const units = []
    for (const [ui, u] of entry.units.entries()) {
      const parsedUnit = parseWith(unit, u.file, u.data, errors)
      if (!parsedUnit) continue
      units.push({
        ...parsedUnit,
        file: u.file,
        sort: ui + 1,
        lessons: parsedUnit.lessons.map((l, li) => ({
          ...l,
          sort: li + 1,
          explanations: l.explanations.map((e, ei) => ({ ...e, sort: ei + 1 })),
          exercises: l.exercises.map((x, xi) => ({ ...x, sort: xi + 1 })),
        })),
      })
    }
    courses.push({ ...parsedCourse, file: entry.course.file, units })
  }

  return { content: { lexemes, sentences, courses }, errors }
}

function readJson(file, root, errors) {
  const rel = path.relative(root, file).split(path.sep).join('/')
  try {
    return { file: rel, data: JSON.parse(fs.readFileSync(file, 'utf8')) }
  } catch (err) {
    errors.push(`${rel}: ${err instanceof Error ? err.message : String(err)}`)
    return null
  }
}

function jsonFiles(dir) {
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => path.join(dir, f))
}

/** Reads `root` (default: ./content) and returns the parsed content plus all errors found. */
export function loadContent(root = path.join(process.cwd(), 'content')) {
  const readErrors = []
  const read = (files) => files.map((f) => readJson(f, root, readErrors)).filter(Boolean)
  const courses = []
  const coursesDir = path.join(root, 'courses')
  if (fs.existsSync(coursesDir)) {
    for (const name of fs.readdirSync(coursesDir).sort()) {
      const dir = path.join(coursesDir, name)
      if (!fs.statSync(dir).isDirectory()) continue
      const courseFile = readJson(path.join(dir, 'course.json'), root, readErrors)
      if (courseFile)
        courses.push({
          dir: name,
          course: courseFile,
          units: read(jsonFiles(path.join(dir, 'units'))),
        })
    }
  }
  const raw = {
    lexicon: read(jsonFiles(path.join(root, 'lexicon'))),
    sentences: read(jsonFiles(path.join(root, 'sentences'))),
    courses,
  }
  const { content, errors } = parseContent(raw)
  return { content, errors: [...readErrors, ...errors] }
}
