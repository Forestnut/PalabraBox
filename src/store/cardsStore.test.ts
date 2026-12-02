import { beforeEach, describe, expect, it } from 'vitest'
import { useCardsStore } from './cardsStore'

const NOW = new Date('2026-12-02T10:00:00Z')

describe('cardsStore', () => {
  beforeEach(() => useCardsStore.getState().resetLocal())

  it('records a review and advances the card', () => {
    useCardsStore.getState().review('lx-1', 'good', NOW)
    const s = useCardsStore.getState().states['lx-1']
    expect(s.box).toBe(1)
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
})
