import { describe, expect, it } from 'vitest'
import { COURSES, courseFor, DEFAULT_COURSE_SLUG } from './courses'

describe('courseFor', () => {
  it('returns a playable course by slug', () => {
    expect(courseFor('es-en').slug).toBe('es-en')
  })

  it('falls back to the default for unknown, announced-only or missing slugs', () => {
    expect(courseFor('xx-yy').slug).toBe(DEFAULT_COURSE_SLUG)
    expect(courseFor('en-pl').slug).toBe(DEFAULT_COURSE_SLUG) // announced, not playable yet
    expect(courseFor(null).slug).toBe(DEFAULT_COURSE_SLUG)
  })

  it('names every course by its languages and never pairs a language with itself', () => {
    for (const c of COURSES) {
      expect(c.slug).toBe(`${c.source}-${c.target}`)
      expect(c.source).not.toBe(c.target)
    }
  })
})
