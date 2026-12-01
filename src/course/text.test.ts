import { describe, expect, it } from 'vitest'
import { gradeText, levenshtein, normalizeAnswer, splitForBlank, tokenize } from './text'

describe('tokenize', () => {
  it('drops punctuation and keeps contractions and hyphenated words', () => {
    expect(tokenize("¡Hola! I'm well-known, thanks.")).toEqual([
      'Hola',
      "I'm",
      'well-known',
      'thanks',
    ])
  })
  it('treats the typographic apostrophe like the plain one', () => {
    expect(tokenize('I’m here')).toEqual(["I'm", 'here'])
  })
})

describe('normalizeAnswer', () => {
  it('ignores case, punctuation and extra spaces but keeps accents', () => {
    expect(normalizeAnswer('  ¿Cómo   ESTÁS? ')).toBe('cómo estás')
  })
})

describe('levenshtein', () => {
  it('counts single edits', () => {
    expect(levenshtein('hello', 'hello')).toBe(0)
    expect(levenshtein('hello', 'helo')).toBe(1)
    expect(levenshtein('hello', 'jello')).toBe(1)
    expect(levenshtein('kitten', 'sitting')).toBe(3)
  })
})

describe('gradeText', () => {
  const accepted = ['Thank you very much.', 'Thanks a lot.']

  it('accepts the main answer regardless of case and punctuation', () => {
    expect(gradeText('thank you very much', accepted)).toEqual({
      verdict: 'correct',
      matched: 'Thank you very much.',
    })
  })

  it('accepts an accepted variant', () => {
    expect(gradeText('Thanks a lot!', accepted).verdict).toBe('correct')
  })

  it('accepts a missing accent but flags it', () => {
    expect(gradeText('Si, por favor', ['Sí, por favor.'])).toEqual({
      verdict: 'accent',
      matched: 'Sí, por favor.',
    })
  })

  it('accepts a single typo in a long enough answer but flags it', () => {
    expect(gradeText('thank you very mutch', accepted)).toEqual({
      verdict: 'typo',
      matched: 'Thank you very much.',
    })
  })

  it('does not treat a one-letter change in a short answer as a typo', () => {
    expect(gradeText('yet', ['yes']).verdict).toBe('wrong')
  })

  it('rejects a different answer and reports the main answer', () => {
    expect(gradeText('goodbye', accepted)).toEqual({
      verdict: 'wrong',
      matched: 'Thank you very much.',
    })
  })

  it('rejects an empty answer', () => {
    expect(gradeText('   ', accepted).verdict).toBe('wrong')
  })
})

describe('splitForBlank', () => {
  it('splits the text around the n-th word, keeping punctuation', () => {
    expect(splitForBlank('I have a dog.', 1)).toEqual({
      before: 'I ',
      answer: 'have',
      after: ' a dog.',
    })
  })
  it('counts words like the content linter does', () => {
    expect(splitForBlank("¡Hola, I'm Ana!", 1)).toEqual({
      before: '¡Hola, ',
      answer: "I'm",
      after: ' Ana!',
    })
  })
  it('returns null when the index is outside the sentence', () => {
    expect(splitForBlank('Hi.', 3)).toBeNull()
  })
})
