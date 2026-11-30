import { describe, expect, it } from 'vitest'
import { foreignScriptIssue, normalizeText, tokenize } from './text.mjs'

describe('tokenize', () => {
  it('splits words and drops punctuation', () => {
    expect(tokenize('Can I have a coffee, please?')).toEqual([
      'Can',
      'I',
      'have',
      'a',
      'coffee',
      'please',
    ])
  })
  it('keeps contractions and hyphenated words together', () => {
    expect(tokenize("I'm a well-known teacher.")).toEqual(["I'm", 'a', 'well-known', 'teacher'])
  })
  it('handles Spanish inverted punctuation and accents', () => {
    expect(tokenize('¿Dónde está el baño?')).toEqual(['Dónde', 'está', 'el', 'baño'])
  })
})

describe('normalizeText', () => {
  it('lowercases, strips punctuation and collapses spaces but keeps accents', () => {
    expect(normalizeText('  ¡Está   AQUÍ!  ')).toBe('está aquí')
  })
})

describe('foreignScriptIssue', () => {
  it('flags Spanish punctuation in English text', () => {
    expect(foreignScriptIssue('¿Where is it?', 'en')).toMatch(/¿/)
  })
  it('flags Polish letters in Spanish text', () => {
    expect(foreignScriptIssue('Dzień dobry', 'es')).toMatch(/ń/)
  })
  it('flags Spanish letters in Polish text', () => {
    expect(foreignScriptIssue('Está bien', 'pl')).not.toBeNull()
  })
  it('accepts loanwords such as café in English', () => {
    expect(foreignScriptIssue('A café, please.', 'en')).toBeNull()
  })
  it('accepts clean text', () => {
    expect(foreignScriptIssue('Hola, ¿qué tal?', 'es')).toBeNull()
    expect(foreignScriptIssue('Dzień dobry', 'pl')).toBeNull()
  })
})
