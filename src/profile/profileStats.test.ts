import { describe, expect, it } from 'vitest'
import { countStamps, greetingName } from './profileStats'

const lp = (bestAccuracy: number) => ({
  bestAccuracy,
  completions: 1,
  lastCompletedAt: '2026-12-04T00:00:00Z',
})

describe('profile stats', () => {
  it('counts stamps with the database thresholds', () => {
    expect(countStamps({ a: lp(1), b: lp(0.95), c: lp(0.9), d: lp(0.8), e: lp(0.5) })).toEqual({
      gold: 2,
      silver: 2,
      bronze: 1,
    })
    expect(countStamps({})).toEqual({ gold: 0, silver: 0, bronze: 0 })
  })

  it('greets by display name, then e-mail, then nobody', () => {
    expect(greetingName('  Ola ', 'a@b.c')).toBe('Ola')
    expect(greetingName(null, 'jakub@x.io')).toBe('jakub')
    expect(greetingName('', null)).toBeNull()
  })
})
