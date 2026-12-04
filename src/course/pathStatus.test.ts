import { describe, expect, it } from 'vitest'
import { lessonIdsFrom, lessonIdsThrough, lessonStatuses } from './pathStatus'

const units = [{ lessons: [{ id: 'l1' }, { id: 'l2' }] }, { lessons: [{ id: 'l3' }] }]

describe('lessonStatuses', () => {
  it('opens only the first lesson of a fresh course', () => {
    expect(lessonStatuses(units, {})).toEqual({ l1: 'current', l2: 'locked', l3: 'locked' })
  })

  it('opens the next lesson, across units, once the previous one is done', () => {
    expect(lessonStatuses(units, { l1: true, l2: true })).toEqual({
      l1: 'done',
      l2: 'done',
      l3: 'current',
    })
  })

  it('keeps finished lessons replayable and marks everything done at the end', () => {
    expect(lessonStatuses(units, { l1: true, l2: true, l3: true })).toEqual({
      l1: 'done',
      l2: 'done',
      l3: 'done',
    })
  })

  it('ignores progress for lessons that no longer exist', () => {
    expect(lessonStatuses(units, { gone: true }).l1).toBe('current')
  })

  it('a lesson done out of order (e.g. after content changed) stays open', () => {
    expect(lessonStatuses(units, { l2: true })).toEqual({ l1: 'current', l2: 'done', l3: 'locked' })
  })
})

describe('path cascades', () => {
  it('lists a lesson and everything before it', () => {
    expect(lessonIdsThrough(units, 'l2')).toEqual(['l1', 'l2'])
    expect(lessonIdsThrough(units, 'l3')).toEqual(['l1', 'l2', 'l3'])
    expect(lessonIdsThrough(units, 'nope')).toEqual([])
  })
  it('lists a lesson and everything after it', () => {
    expect(lessonIdsFrom(units, 'l2')).toEqual(['l2', 'l3'])
    expect(lessonIdsFrom(units, 'l1')).toEqual(['l1', 'l2', 'l3'])
    expect(lessonIdsFrom(units, 'nope')).toEqual([])
  })
})
