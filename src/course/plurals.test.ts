import { describe, expect, it } from 'vitest'
import { lessonsKey } from './plurals'

describe('lessonsKey', () => {
  it('uses the Polish forms: 1 lekcję, 2-4 lekcje, 5+ lekcji', () => {
    expect([1, 2, 4, 5, 12, 22, 25].map((n) => lessonsKey('pl', n))).toEqual([
      'questLessonsOne',
      'questLessonsFew',
      'questLessonsFew',
      'questLessonsMany',
      'questLessonsMany',
      'questLessonsFew',
      'questLessonsMany',
    ])
  })
  it('has just one and many in English and Spanish', () => {
    expect(lessonsKey('en', 1)).toBe('questLessonsOne')
    expect(lessonsKey('es', 3)).toBe('questLessonsMany')
  })
})
