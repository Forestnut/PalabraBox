import { beforeEach, describe, expect, it } from 'vitest'
import { MAX_STORED_MISTAKES, missedCount, useMistakesStore } from './mistakesStore'

beforeEach(() => useMistakesStore.getState().resetLocal())

describe('mistakesStore', () => {
  it('adds first-try misses and clears what was got right', () => {
    const { recordLesson } = useMistakesStore.getState()
    recordLesson('pl-es', 'l1', ['a', 'b'], ['c'])
    expect(Object.keys(useMistakesStore.getState().missed).sort()).toEqual(['a', 'b'])
    recordLesson('pl-es', 'l1', [], ['a'])
    expect(Object.keys(useMistakesStore.getState().missed)).toEqual(['b'])
  })

  it('counts per course', () => {
    const { recordLesson } = useMistakesStore.getState()
    recordLesson('pl-es', 'l1', ['a'], [])
    recordLesson('es-en', 'l2', ['b', 'c'], [])
    const { missed } = useMistakesStore.getState()
    expect(missedCount(missed, 'pl-es')).toBe(1)
    expect(missedCount(missed, 'es-en')).toBe(2)
  })

  it('keeps only the most recent mistakes', () => {
    const { recordLesson } = useMistakesStore.getState()
    const ids = Array.from({ length: MAX_STORED_MISTAKES + 5 }, (_, i) => `e${i}`)
    ids.forEach((id, i) =>
      recordLesson('pl-es', 'l', [id], [], new Date(2026, 0, 1, 0, 0, i).toISOString()),
    )
    const { missed } = useMistakesStore.getState()
    expect(Object.keys(missed)).toHaveLength(MAX_STORED_MISTAKES)
    expect(missed['e0']).toBeUndefined()
    expect(missed[`e${MAX_STORED_MISTAKES + 4}`]).toBeDefined()
  })

  it('clear drops the given ids', () => {
    useMistakesStore.getState().recordLesson('pl-es', 'l1', ['a', 'b'], [])
    useMistakesStore.getState().clear(['a'])
    expect(Object.keys(useMistakesStore.getState().missed)).toEqual(['b'])
  })
})
