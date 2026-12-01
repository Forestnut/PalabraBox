import { describe, expect, it } from 'vitest'
import { lessonFixture } from './__fixtures__/lesson'
import { buildExercise, formLabel, speakableText } from './exercises'
import { lessonSchema, type Exercise } from './types'

const lesson = lessonSchema.parse(lessonFixture)
const byId = (id: string): Exercise => lesson.exercises.find((e) => e.id === id)!
const noShuffle = <T>(items: T[]) => [...items]
const build = (id: string) => buildExercise(byId(id), lesson.course, noShuffle)

describe('lessonSchema', () => {
  it('parses the real RPC shape', () => {
    expect(lesson.exercises).toHaveLength(7)
    expect(lesson.explanations[0].boxik_mood).toBe('thinking')
  })

  it('falls back to a happy Boxik for an unknown mood', () => {
    const odd = structuredClone(lessonFixture)
    odd.explanations[0].boxik_mood = 'grumpy'
    expect(lessonSchema.parse(odd).explanations[0].boxik_mood).toBe('happy')
  })
})

describe('buildExercise', () => {
  it('translate_choice source_to_target: Spanish prompt, English options', () => {
    const v = build('tc-s2t')
    expect(v).toMatchObject({
      kind: 'choice',
      instruction: 'translate_choice',
      prompt: { text: 'hola', lang: 'es' },
      listen: null,
      answerId: 'lx-hello',
      solution: 'hello',
      solutionAudio: { text: 'hello', lang: 'en' },
    })
    if (v?.kind !== 'choice') throw new Error('expected a choice')
    expect(v.options.map((o) => o.text)).toEqual(['hello', 'goodbye', 'please', 'sorry'])
    expect(v.options.every((o) => o.lang === 'en')).toBe(true)
  })

  it('translate_choice target_to_source: English prompt that can be heard, Spanish options', () => {
    const v = build('tc-t2s')
    expect(v).toMatchObject({
      prompt: { text: 'sorry', lang: 'en' },
      listen: { text: 'sorry', lang: 'en' },
      answerId: 'lx-sorry',
      solution: 'lo siento',
    })
    if (v?.kind !== 'choice') throw new Error('expected a choice')
    expect(v.options.map((o) => o.lang)).toEqual(['es', 'es', 'es', 'es'])
  })

  it('listen_choice: plays English, options show the Spanish meaning', () => {
    const v = build('lc')
    expect(v).toMatchObject({
      prompt: null,
      listen: { text: 'goodbye', lang: 'en' },
      answerId: 'lx-goodbye',
      solution: 'goodbye — adiós',
    })
    if (v?.kind !== 'choice') throw new Error('expected a choice')
    expect(v.options.map((o) => o.text)).toEqual(['adiós', 'hola', 'no', 'sí'])
  })

  it('fill_blank: English sentence with a gap, Spanish hint, English options', () => {
    const v = build('fb')
    expect(v).toMatchObject({
      kind: 'choice',
      instruction: 'fill_blank',
      blank: { before: 'I ', after: ' happy.' },
      hint: 'Estoy contento.',
      answerId: 'lx-am',
      solution: 'I am happy.',
      solutionAudio: { text: 'I am happy.', lang: 'en' },
    })
    if (v?.kind !== 'choice') throw new Error('expected a choice')
    expect(v.options.map((o) => o.text)).toEqual(['am', 'are', 'be', 'is'])
  })

  it('word_bank: sentence words plus extra tiles, punctuation removed', () => {
    const v = build('wb')
    expect(v).toMatchObject({
      kind: 'bank',
      prompt: { text: 'Muchas gracias.', lang: 'es' },
      accepted: ['Thank you very much.', 'Thanks very much.', 'Thanks a lot.'],
      solution: 'Thank you very much.',
    })
    if (v?.kind !== 'bank') throw new Error('expected a bank')
    expect(v.tiles.map((t) => t.text)).toEqual(['Thank', 'you', 'very', 'much', 'thanks', 'many'])
    expect(new Set(v.tiles.map((t) => t.id)).size).toBe(6)
  })

  it('type_translation: Spanish prompt, typed English answer with variants', () => {
    expect(build('tt')).toMatchObject({
      kind: 'type',
      instruction: 'type_translation',
      prompt: { text: 'Sí, por favor.', lang: 'es' },
      listen: null,
      answerLang: 'en',
      accepted: ['Yes, please.'],
    })
  })

  it('listen_type: dictation accepts only what was said, not alternative translations', () => {
    expect(build('lt')).toMatchObject({
      kind: 'type',
      instruction: 'listen_type',
      prompt: null,
      listen: { text: 'No, thank you.', lang: 'en' },
      answerLang: 'en',
      accepted: ['No, thank you.'],
    })
  })

  it('returns null for an exercise type the engine does not support yet', () => {
    expect(
      buildExercise({ ...byId('lc'), type: 'match_pairs' }, lesson.course, noShuffle),
    ).toBeNull()
  })

  it('returns null when content is incomplete instead of rendering a broken exercise', () => {
    const broken = { ...byId('tt'), sentence: null }
    expect(buildExercise(broken, lesson.course, noShuffle)).toBeNull()
  })
})

describe('formLabel', () => {
  it('puts the article in front of a noun', () => {
    expect(formLabel({ lemma: 'perro', article: 'el' })).toBe('el perro')
    expect(formLabel({ lemma: 'dog', article: null })).toBe('dog')
  })
})

describe('speakableText', () => {
  it('drops IPA transcriptions so TTS does not read them', () => {
    expect(speakableText('Hello. /həˈləʊ/')).toBe('Hello.')
  })
})
