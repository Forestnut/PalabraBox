import { beforeEach, describe, expect, it } from 'vitest'
import { useCardsStore } from './cardsStore'

const NOW = new Date('2026-12-02T10:00:00Z')

describe('cardsStore', () => {
  beforeEach(() => useCardsStore.getState().resetLocal())

  it('records a review and advances the card', () => {
    useCardsStore.getState().review('lx-1', 'good', NOW)
    const s = useCardsStore.getState().states['lx-1']
    expect(s.box).toBe(2)
    expect(s.reps).toBe(1)
  })

  it('keeps counting reviews on the same card', () => {
    const { review } = useCardsStore.getState()
    review('lx-1', 'good', NOW)
    review('lx-1', 'again', NOW)
    const s = useCardsStore.getState().states['lx-1']
    expect(s.box).toBe(0)
    expect(s.lapses).toBe(1)
    expect(s.reps).toBe(2)
  })

  it('resetLocal forgets everything', () => {
    useCardsStore.getState().review('lx-1', 'easy', NOW)
    useCardsStore.getState().resetLocal()
    expect(useCardsStore.getState().states).toEqual({})
  })

  it('restore puts a graded card back, or makes a never-studied card new again', () => {
    const { review, restore } = useCardsStore.getState()
    review('lx-1', 'good', NOW)
    const before = useCardsStore.getState().states['lx-1']
    review('lx-1', 'easy', NOW)
    restore('lx-1', before)
    expect(useCardsStore.getState().states['lx-1']).toMatchObject({
      box: before.box,
      reps: before.reps,
      dueAt: before.dueAt,
    })
    restore('lx-1', undefined)
    expect('lx-1' in useCardsStore.getState().states).toBe(false)
  })

  it('remembers reset cards until the account has been told, and clears them on sign-out', () => {
    const { review, resetCards, applySync, resetLocal } = useCardsStore.getState()
    review('lx-1', 'good', NOW)
    resetCards(['lx-1', 'lx-2'])
    expect(useCardsStore.getState().pendingForget).toEqual(['lx-1', 'lx-2'])
    applySync({}, ['lx-1'])
    expect(useCardsStore.getState().pendingForget).toEqual(['lx-2'])
    resetLocal()
    expect(useCardsStore.getState().pendingForget).toEqual([])
  })
})

describe('cardsStore undo and reset ordering', () => {
  it('stamps a restored card freshly so the undo can sync', () => {
    useCardsStore.getState().resetLocal()
    const old = {
      box: 1,
      dueAt: '2026-01-01T00:00:00.000Z',
      reps: 1,
      lapses: 0,
      updatedAt: '2026-01-01T00:00:00.000Z',
    }
    useCardsStore.getState().restore('a', old as never)
    expect((useCardsStore.getState().states.a?.updatedAt ?? '') > old.updatedAt).toBe(true)
  })
  it('a new review cancels a pending forget', () => {
    useCardsStore.getState().resetLocal()
    useCardsStore.getState().resetCards(['a'])
    useCardsStore.getState().review('a', 'good' as never)
    expect(useCardsStore.getState().pendingForget).toEqual([])
  })
  it('undoing a first review forgets the card remotely too', () => {
    useCardsStore.getState().resetLocal()
    useCardsStore.getState().review('a', 'good' as never)
    useCardsStore.getState().restore('a', undefined)
    expect(useCardsStore.getState().pendingForget).toEqual(['a'])
  })
})
