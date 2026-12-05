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

describe('mistakesStore sync', () => {
  const m = (at: string, lessonId = 'l1') => ({ lessonId, course: 'pl-es', at })

  it('remembers fixes until the account has them', () => {
    const { recordLesson } = useMistakesStore.getState()
    recordLesson('pl-es', 'l1', ['a', 'b'], [], '2026-12-05T10:00:00Z')
    recordLesson('pl-es', 'l1', [], ['a', 'zzz'], '2026-12-05T11:00:00Z')
    const s = useMistakesStore.getState()
    expect(s.pendingClear).toEqual({ a: '2026-12-05T11:00:00Z' }) // zzz was never a mistake
    useMistakesStore
      .getState()
      .applySync({ b: s.missed.b }, s.missed, { a: '2026-12-05T11:00:00Z' })
    expect(useMistakesStore.getState().pendingClear).toEqual({})
  })

  it('a new miss cancels a pending fix', () => {
    const { recordLesson } = useMistakesStore.getState()
    recordLesson('pl-es', 'l1', ['a'], [], '2026-12-05T10:00:00Z')
    recordLesson('pl-es', 'l1', [], ['a'], '2026-12-05T11:00:00Z')
    recordLesson('pl-es', 'l1', ['a'], [], '2026-12-05T12:00:00Z')
    expect(useMistakesStore.getState().pendingClear).toEqual({})
  })

  it('adds mistakes from another device and keeps the newer copy', () => {
    useMistakesStore.getState().recordLesson('pl-es', 'l1', ['a'], [], '2026-12-05T10:00:00Z')
    useMistakesStore
      .getState()
      .applySync({ a: m('2026-12-05T09:00:00Z', 'old'), b: m('2026-12-05T09:30:00Z') }, {}, {})
    const { missed } = useMistakesStore.getState()
    expect(missed.a.lessonId).toBe('l1')
    expect(Object.keys(missed).sort()).toEqual(['a', 'b'])
  })

  it('drops a mistake the account no longer has (fixed on another device)', () => {
    useMistakesStore.getState().recordLesson('pl-es', 'l1', ['a', 'b'], [], '2026-12-05T10:00:00Z')
    const sent = useMistakesStore.getState().missed
    useMistakesStore.getState().applySync({ b: sent.b }, sent, {})
    expect(Object.keys(useMistakesStore.getState().missed)).toEqual(['b'])
  })

  it('keeps a mistake made while the call was in flight', () => {
    useMistakesStore.getState().recordLesson('pl-es', 'l1', ['a'], [], '2026-12-05T10:00:00Z')
    const sent = useMistakesStore.getState().missed
    useMistakesStore.getState().recordLesson('pl-es', 'l1', ['a'], [], '2026-12-05T10:05:00Z')
    useMistakesStore.getState().applySync({}, sent, {})
    expect(Object.keys(useMistakesStore.getState().missed)).toEqual(['a'])
  })

  it('does not bring back a mistake fixed during the call', () => {
    useMistakesStore.getState().recordLesson('pl-es', 'l1', ['a'], [], '2026-12-05T10:00:00Z')
    const sent = useMistakesStore.getState().missed
    useMistakesStore.getState().clear(['a'], '2026-12-05T10:05:00Z')
    useMistakesStore.getState().applySync({ a: sent.a }, sent, {})
    expect(useMistakesStore.getState().missed.a).toBeUndefined()
    expect(useMistakesStore.getState().pendingClear.a).toBe('2026-12-05T10:05:00Z')
  })

  it('keeps a newer fix queued when an older one of the same exercise was acknowledged', () => {
    const { recordLesson } = useMistakesStore.getState()
    recordLesson('pl-es', 'l1', ['a'], [], '2026-12-05T10:00:00Z')
    recordLesson('pl-es', 'l1', [], ['a'], '2026-12-05T10:01:00Z')
    const sentCleared = { ...useMistakesStore.getState().pendingClear }
    // meanwhile: missed again, then fixed again
    recordLesson('pl-es', 'l1', ['a'], [], '2026-12-05T10:02:00Z')
    recordLesson('pl-es', 'l1', [], ['a'], '2026-12-05T10:03:00Z')
    useMistakesStore.getState().applySync({ a: m('2026-12-05T10:02:00Z') }, {}, sentCleared)
    const s = useMistakesStore.getState()
    expect(s.pendingClear.a).toBe('2026-12-05T10:03:00Z')
    expect(s.missed.a).toBeUndefined()
  })
})
