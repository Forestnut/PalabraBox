// Shapes returned by the schema v2 RPCs `get_course_tree` and `get_lesson`
// (supabase/migrations/20261201090000_schema_v2_courses_lexicon.sql). Parsed with zod at the
// boundary so a content or schema drift fails loudly instead of rendering a broken exercise.

import { z } from 'zod'

const lang = z.string().min(2)
const nullableString = z.string().nullable().optional()

export const lessonKind = z.enum(['learn', 'practice', 'review', 'checkpoint'])
export const exerciseType = z.enum([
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
])
export type ExerciseType = z.infer<typeof exerciseType>

const courseInfo = z.object({
  id: z.string(),
  slug: z.string(),
  source_lang: lang,
  target_lang: lang,
  source_dialect: nullableString,
  target_dialect: nullableString,
})

export const courseTreeSchema = courseInfo.extend({
  status: z.string(),
  title: z.string().nullable(),
  description: nullableString,
  units: z.array(
    z.object({
      id: z.string(),
      slug: z.string(),
      sort: z.number(),
      cefr: z.string().nullable(),
      icon_key: nullableString,
      title: z.string().nullable(),
      description: nullableString,
      lessons: z.array(
        z.object({
          id: z.string(),
          slug: z.string(),
          sort: z.number(),
          kind: lessonKind,
          title: z.string().nullable(),
        }),
      ),
    }),
  ),
})
export type CourseTree = z.infer<typeof courseTreeSchema>
export type CourseUnit = CourseTree['units'][number]
export type CourseLessonRef = CourseUnit['lessons'][number]

const lexemeForm = z.object({
  lemma: z.string(),
  article: nullableString,
  gender: nullableString,
  plural: nullableString,
  ipa: nullableString,
  audio_path: nullableString,
  dialect: nullableString,
})
export type LexemeForm = z.infer<typeof lexemeForm>

const lexeme = z.object({
  id: z.string(),
  slug: z.string(),
  pos: z.string(),
  cefr: z.string().nullable().optional(),
  illustration_key: nullableString,
  role: z.enum(['subject', 'distractor', 'blank_answer']),
  forms: z.record(z.string(), lexemeForm),
})
export type Lexeme = z.infer<typeof lexeme>

const sentenceText = z.object({
  text: z.string(),
  audio_path: nullableString,
  accepted_variants: z.array(z.string()).nullable().optional(),
  dialect: nullableString,
})
export type SentenceText = z.infer<typeof sentenceText>

const exercise = z.object({
  id: z.string(),
  sort: z.number(),
  type: exerciseType,
  difficulty: z.number().nullable().optional(),
  payload: z.record(z.string(), z.unknown()),
  sentence: z
    .object({
      id: z.string(),
      cefr: z.string().nullable().optional(),
      texts: z.record(z.string(), sentenceText),
    })
    .nullable(),
  lexemes: z.array(lexeme),
})
export type Exercise = z.infer<typeof exercise>

export const boxikMood = z.enum([
  'happy',
  'thinking',
  'cheering',
  'sad',
  'sleeping',
  'surprised',
  'proud',
])
export type BoxikMood = z.infer<typeof boxikMood>

const explanation = z.object({
  id: z.string(),
  sort: z.number(),
  kind: z.string(),
  boxik_mood: boxikMood.catch('happy'),
  title: z.string().nullable(),
  body_md: z.string().nullable(),
  examples: z
    .array(z.object({ source: z.string(), target: z.string() }))
    .nullable()
    .optional(),
})
export type Explanation = z.infer<typeof explanation>

export const lessonSchema = z.object({
  id: z.string(),
  slug: z.string(),
  kind: lessonKind,
  unit_id: z.string(),
  title: z.string().nullable(),
  course: courseInfo,
  explanations: z.array(explanation),
  exercises: z.array(exercise),
})
export type Lesson = z.infer<typeof lessonSchema>
export type CourseInfo = z.infer<typeof courseInfo>
