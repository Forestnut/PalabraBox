import { describe, expect, it } from 'vitest'
import { contentId, uuidV5 } from './ids.mjs'

describe('uuidV5', () => {
  it('matches the RFC 4122 reference vector (DNS namespace, www.example.com)', () => {
    expect(uuidV5('www.example.com', '6ba7b810-9dad-11d1-80b4-00c04fd430c8')).toBe(
      '2ed6657d-e927-568b-95e1-2665a8aea6a2',
    )
  })
})

describe('contentId', () => {
  it('is deterministic', () => {
    expect(contentId('lexeme', 'dog')).toBe(contentId('lexeme', 'dog'))
  })
  it('differs per kind and per key', () => {
    expect(contentId('lexeme', 'dog')).not.toBe(contentId('sentence', 'dog'))
    expect(contentId('lexeme', 'dog')).not.toBe(contentId('lexeme', 'cat'))
  })
  it('produces a version-5 UUID', () => {
    expect(contentId('lexeme', 'dog')).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    )
  })
})
