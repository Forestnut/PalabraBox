import { beforeEach, describe, expect, it } from 'vitest'
import { selectDoneLessons, useCourseProgressStore } from './courseProgressStore'

describe('courseProgressStore', () => {
  beforeEach(() => useCourseProgressStore.setState({ lessons: {}, ownerId: null }))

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

  it('adopts progress played before the first session', () => {
    const { recordLesson, switchOwner } = useCourseProgressStore.getState()
    recordLesson('l1', 1, '2026-12-01T10:00:00Z')
    switchOwner('user-a')
    expect(useCourseProgressStore.getState().ownerId).toBe('user-a')
    expect(Object.keys(useCourseProgressStore.getState().lessons)).toEqual(['l1'])
  })

  it('drops the cache when a different user signs in, keeps it for the same user', () => {
    const { recordLesson, switchOwner } = useCourseProgressStore.getState()
    switchOwner('user-a')
    recordLesson('l1', 1, '2026-12-01T10:00:00Z')
    switchOwner('user-a')
    expect(Object.keys(useCourseProgressStore.getState().lessons)).toEqual(['l1'])
    switchOwner('user-b')
    expect(useCourseProgressStore.getState().lessons).toEqual({})
    expect(useCourseProgressStore.getState().ownerId).toBe('user-b')
  })

  it('ignores a missing session (offline guest keeps its local progress)', () => {
    const { recordLesson, switchOwner } = useCourseProgressStore.getState()
    switchOwner('user-a')
    recordLesson('l1', 1, '2026-12-01T10:00:00Z')
    switchOwner(null)
    expect(useCourseProgressStore.getState().ownerId).toBe('user-a')
    expect(Object.keys(useCourseProgressStore.getState().lessons)).toEqual(['l1'])
  })

  it('forgets everything on sign-out', () => {
    const { recordLesson, switchOwner, resetLocal } = useCourseProgressStore.getState()
    switchOwner('user-a')
    recordLesson('l1', 1, '2026-12-01T10:00:00Z')
    resetLocal()
    expect(useCourseProgressStore.getState().lessons).toEqual({})
    expect(useCourseProgressStore.getState().ownerId).toBeNull()
  })
})
