import { beforeEach, describe, expect, it } from 'vitest'
import { selectDoneLessons, useCourseProgressStore } from './courseProgressStore'

describe('courseProgressStore', () => {
  beforeEach(() => useCourseProgressStore.setState({ lessons: {} }))

  it('records a finished lesson', () => {
    useCourseProgressStore.getState().recordLesson('l1', 0.8, '2026-12-01T10:00:00Z')
    expect(useCourseProgressStore.getState().lessons.l1).toEqual({
      bestAccuracy: 0.8,
      completions: 1,
      lastCompletedAt: '2026-12-01T10:00:00Z',
    })
  })

  it('keeps the best accuracy and counts replays', () => {
    const { recordLesson } = useCourseProgressStore.getState()
    recordLesson('l1', 0.9, '2026-12-01T10:00:00Z')
    recordLesson('l1', 0.5, '2026-12-02T10:00:00Z')
    expect(useCourseProgressStore.getState().lessons.l1).toEqual({
      bestAccuracy: 0.9,
      completions: 2,
      lastCompletedAt: '2026-12-02T10:00:00Z',
    })
  })

  it('exposes finished lessons for the path', () => {
    useCourseProgressStore.getState().recordLesson('l1', 1, '2026-12-01T10:00:00Z')
    expect(selectDoneLessons(useCourseProgressStore.getState())).toEqual({ l1: true })
  })
})
