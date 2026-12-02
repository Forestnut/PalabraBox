import { describe, expect, it } from 'vitest'
import { legalDoc } from './content'
import { CONTACT_EMAIL } from './contact'

describe('legal content', () => {
  for (const kind of ['privacy', 'terms'] as const) {
    it(`${kind} exists in es, en and pl with the same number of sections`, () => {
      const counts = ['es', 'en', 'pl'].map((l) => legalDoc(kind, l).sections.length)
      expect(new Set(counts).size).toBe(1)
    })
    it(`${kind} falls back to English and names the contact`, () => {
      expect(legalDoc(kind, 'de')).toBe(legalDoc(kind, 'en'))
      const text = JSON.stringify(legalDoc(kind, 'en'))
      expect(text).toContain(CONTACT_EMAIL)
    })
  }
})
