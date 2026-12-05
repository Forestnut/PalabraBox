import { describe, expect, it } from 'vitest'
import { buildPracticeLesson, pickMistakeIds } from './practice'
import type { Lesson } from './types'

const m = (lessonId: string, at: string, course = 'pl-es') => ({ lessonId, course, at })

describe('pickMistakeIds', () => {
  it('only this course, newest first', () => {
    const ids = pickMistakeIds(
      { a: m('l1', '2026-01-01'), b: m('l1', '2026-01-03'), c: m('l9', '2026-01-04', 'es-en') },
      'pl-es',
    )
    expect(ids).toEqual(['b', 'a'])
  })

  it('spreads over lessons and respects the size', () => {
    const missed = {
      a1: m('A', '2026-01-05'),
      a2: m('A', '2026-01-04'),
      a3: m('A', '2026-01-03'),
      b1: m('B', '2026-01-02'),
      b2: m('B', '2026-01-01'),
    }
    expect(pickMistakeIds(missed, 'pl-es', 4)).toEqual(['a1', 'b1', 'a2', 'b2'])
  })

  it('is empty without mistakes', () => {
    expect(pickMistakeIds({}, 'pl-es')).toEqual([])
  })
})

describe('buildPracticeLesson', () => {
  const lesson = (id: string, exerciseIds: string[]) =>
    ({
      id,
      slug: id,
      kind: 'learn',
      unit_id: 'u',
      title: id,
      course: { id: 'c', slug: 'pl-es', source_lang: 'pl', target_lang: 'es' },
      explanations: [{ id: 'x' }],
      exercises: exerciseIds.map((e) => ({ id: e })),
    }) as unknown as Lesson

  it('keeps the wanted order, drops unknown ids and has no explanations', () => {
    const out = buildPracticeLesson(
      [lesson('l1', ['a', 'b']), lesson('l2', ['c'])],
      ['c', 'zz', 'a'],
      'T',
    )
    expect(out?.exercises.map((e) => e.id)).toEqual(['c', 'a'])
    expect(out?.explanations).toEqual([])
    expect(out?.title).toBe('T')
  })

  it('is null when nothing is left', () => {
    expect(buildPracticeLesson([lesson('l1', ['a'])], ['zz'], 'T')).toBeNull()
  })
})
