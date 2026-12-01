// Turns a raw exercise from get_lesson into what a screen renders: who says what in which language,
// the options and the accepted answers. Pure and deterministic given `shuffle`, so it is unit-tested.
//
// Language rules (mirrored by scripts/content/lint.mjs, which checks the options as shown here):
//   translate_choice source_to_target  prompt source lemma  -> options target lemmas
//   translate_choice target_to_source  prompt target lemma  -> options source lemmas
//   listen_choice                      hear target lemma    -> options source lemmas
//   fill_blank                         target sentence gap  -> options target lemmas (+ source hint)
//   word_bank                          source sentence      -> build target sentence from tiles
//   type_translation                   one sentence         -> type it in the other language
//   listen_type                        hear target sentence -> type it in the target language

import { splitForBlank, tokenize } from './text'
import type { CourseInfo, Exercise, Lexeme, LexemeForm, SentenceText } from './types'

export interface Speakable {
  text: string
  lang: string
}

export type InstructionKey =
  | 'translate_choice'
  | 'listen_choice'
  | 'fill_blank'
  | 'word_bank'
  | 'type_translation'
  | 'listen_type'

export interface ChoiceOption {
  id: string
  text: string
  lang: string
}

interface ViewBase {
  id: string
  instruction: InstructionKey
  /** Shown in the feedback sheet after answering. */
  solution: string
  /** Read aloud after answering (always target language). */
  solutionAudio: Speakable | null
}

export interface ChoiceView extends ViewBase {
  kind: 'choice'
  prompt: Speakable | null
  listen: Speakable | null
  blank: { before: string; after: string } | null
  hint: string | null
  options: ChoiceOption[]
  answerId: string
}

export interface BankView extends ViewBase {
  kind: 'bank'
  prompt: Speakable
  tiles: { id: string; text: string }[]
  accepted: string[]
}

export interface TypeView extends ViewBase {
  kind: 'type'
  prompt: Speakable | null
  listen: Speakable | null
  answerLang: string
  accepted: string[]
}

export type ExerciseView = ChoiceView | BankView | TypeView

export type Shuffle = <T>(items: T[]) => T[]

export function formLabel(form: Pick<LexemeForm, 'lemma' | 'article'>): string {
  return form.article ? `${form.article} ${form.lemma}` : form.lemma
}

/** Removes IPA like "/həˈləʊ/" so speech synthesis does not spell it out. */
export function speakableText(text: string): string {
  return text
    .replace(/\/[^/\n]+\//g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function label(lexeme: Lexeme, lang: string): string | null {
  const f = lexeme.forms[lang]
  return f ? formLabel(f) : null
}

function sentenceText(ex: Exercise, lang: string): SentenceText | null {
  return ex.sentence?.texts[lang] ?? null
}

function withVariants(t: SentenceText): string[] {
  return [t.text, ...(t.accepted_variants ?? [])]
}

function buildChoice(ex: Exercise, course: CourseInfo, shuffle: Shuffle): ChoiceView | null {
  const src = course.source_lang
  const tgt = course.target_lang
  const answerRole = ex.type === 'fill_blank' ? 'blank_answer' : 'subject'
  const answer = ex.lexemes.find((l) => l.role === answerRole)
  const distractors = ex.lexemes.filter((l) => l.role === 'distractor')
  if (!answer || distractors.length === 0) return null

  const answerTgt = label(answer, tgt)
  const answerSrc = label(answer, src)
  if (!answerTgt || !answerSrc) return null

  const optionLang =
    ex.type === 'listen_choice' ||
    (ex.type === 'translate_choice' && ex.payload.direction === 'target_to_source')
      ? src
      : tgt
  const options: ChoiceOption[] = []
  for (const l of [answer, ...distractors]) {
    const text = label(l, optionLang)
    if (!text) return null
    options.push({ id: l.id, text, lang: optionLang })
  }

  const base = {
    kind: 'choice' as const,
    id: ex.id,
    options: shuffle(options),
    answerId: answer.id,
    blank: null,
    hint: null,
    solutionAudio: { text: answerTgt, lang: tgt },
  }

  if (ex.type === 'translate_choice') {
    const toSource = ex.payload.direction === 'target_to_source'
    return {
      ...base,
      instruction: 'translate_choice',
      prompt: toSource ? { text: answerTgt, lang: tgt } : { text: answerSrc, lang: src },
      listen: toSource ? { text: answerTgt, lang: tgt } : null,
      solution: toSource ? answerSrc : answerTgt,
    }
  }

  if (ex.type === 'listen_choice') {
    return {
      ...base,
      instruction: 'listen_choice',
      prompt: null,
      listen: { text: answerTgt, lang: tgt },
      solution: `${answerTgt} — ${answerSrc}`,
    }
  }

  // fill_blank
  const target = sentenceText(ex, tgt)
  const index = ex.payload.blank_token_index
  if (!target || typeof index !== 'number') return null
  const parts = splitForBlank(target.text, index)
  if (!parts) return null
  return {
    ...base,
    instruction: 'fill_blank',
    prompt: null,
    listen: null,
    blank: { before: parts.before, after: parts.after },
    hint: sentenceText(ex, src)?.text ?? null,
    solution: target.text,
    solutionAudio: { text: target.text, lang: tgt },
  }
}

function buildBank(ex: Exercise, course: CourseInfo, shuffle: Shuffle): BankView | null {
  const target = sentenceText(ex, course.target_lang)
  const source = sentenceText(ex, course.source_lang)
  if (!target || !source) return null
  const extras = (ex.payload.extra_tokens as Record<string, unknown> | undefined)?.[
    course.target_lang
  ]
  const extraTokens = Array.isArray(extras) ? extras.map(String) : []
  const tiles = [...tokenize(target.text), ...extraTokens].map((text, i) => ({
    id: `${ex.id}:${i}`,
    text,
  }))
  return {
    kind: 'bank',
    id: ex.id,
    instruction: 'word_bank',
    prompt: { text: source.text, lang: course.source_lang },
    tiles: shuffle(tiles),
    accepted: withVariants(target),
    solution: target.text,
    solutionAudio: { text: target.text, lang: course.target_lang },
  }
}

function buildType(ex: Exercise, course: CourseInfo): TypeView | null {
  const src = course.source_lang
  const tgt = course.target_lang
  const target = sentenceText(ex, tgt)
  if (!target) return null
  const solutionAudio = { text: target.text, lang: tgt }

  if (ex.type === 'listen_type') {
    return {
      kind: 'type',
      id: ex.id,
      instruction: 'listen_type',
      prompt: null,
      listen: { text: target.text, lang: tgt },
      answerLang: tgt,
      accepted: [target.text],
      solution: target.text,
      solutionAudio,
    }
  }

  const source = sentenceText(ex, src)
  if (!source) return null
  const toSource = ex.payload.direction === 'target_to_source'
  const from = toSource ? target : source
  const to = toSource ? source : target
  return {
    kind: 'type',
    id: ex.id,
    instruction: 'type_translation',
    prompt: { text: from.text, lang: toSource ? tgt : src },
    listen: toSource ? { text: target.text, lang: tgt } : null,
    answerLang: toSource ? src : tgt,
    accepted: withVariants(to),
    solution: to.text,
    solutionAudio,
  }
}

/** Null when the type is not supported yet or the content is incomplete: the lesson skips it. */
export function buildExercise(
  ex: Exercise,
  course: CourseInfo,
  shuffle: Shuffle,
): ExerciseView | null {
  switch (ex.type) {
    case 'translate_choice':
    case 'listen_choice':
    case 'fill_blank':
      return buildChoice(ex, course, shuffle)
    case 'word_bank':
      return buildBank(ex, course, shuffle)
    case 'type_translation':
    case 'listen_type':
      return buildType(ex, course)
    default:
      return null
  }
}
