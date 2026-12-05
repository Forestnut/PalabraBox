import { describe, expect, it } from 'vitest'
import {
  MASTERED_BOX,
  MAX_BOX,
  dueIds,
  grade,
  isDue,
  newState,
  nextIntervalDays,
  summarize,
} from './srs'

const NOW = new Date('2026-12-02T10:00:00Z')
const days = (n: number) => new Date(NOW.getTime() + n * 86_400_000).toISOString()
const later = (n: number) => new Date(NOW.getTime() + n * 86_400_000)

describe('grade (FSRS)', () => {
  it('schedules a new card by the default initial stability', () => {
    const good = grade(newState(), 'good', NOW)
    expect(good.stability).toBeCloseTo(3.173, 2)
    expect(good.dueAt).toBe(days(3))
    expect(good.reps).toBe(1)
    expect(good.lapses).toBe(0)
    expect(grade(newState(), 'easy', NOW).dueAt).toBe(days(16))
  })
  it('"easy" on a new card counts as mastered at once', () => {
    expect(grade(newState(), 'easy', NOW).box).toBeGreaterThanOrEqual(MASTERED_BOX)
    expect(grade(newState(), 'good', NOW).box).toBeLessThan(MASTERED_BOX)
  })
  it('previews the next interval for each answer', () => {
    expect(nextIntervalDays(undefined, 'again', NOW)).toBe(0)
    expect(nextIntervalDays(undefined, 'good', NOW)).toBe(3)
    expect(nextIntervalDays(undefined, 'easy', NOW)).toBe(16)
  })
  it('grows the interval when a card is recalled on time, and more for "easy"', () => {
    const first = grade(newState(), 'good', NOW)
    const due = later(3)
    const good = grade(first, 'good', due)
    const easy = grade(first, 'easy', due)
    expect(new Date(good.dueAt).getTime() - due.getTime()).toBeGreaterThan(3 * 86_400_000)
    expect(easy.stability!).toBeGreaterThan(good.stability!)
  })
  it('rewards a late but successful recall more than an on-time one', () => {
    const first = grade(newState(), 'good', NOW)
    const onTime = grade(first, 'good', later(3))
    const late = grade(first, 'good', later(10))
    expect(late.stability!).toBeGreaterThan(onTime.stability!)
  })
  it('"again" counts a lapse, stays due now and cuts the stability', () => {
    const first = grade(grade(newState(), 'good', NOW), 'good', later(3))
    const lapsed = grade(first, 'again', later(10))
    expect(lapsed.box).toBe(0)
    expect(lapsed.lapses).toBe(1)
    expect(lapsed.dueAt).toBe(later(10).toISOString())
    expect(lapsed.stability!).toBeLessThan(first.stability!)
    expect(lapsed.difficulty!).toBeGreaterThan(first.difficulty!)
  })
  it('keeps difficulty within 1-10 and the interval within a year', () => {
    let s = newState()
    let t = NOW
    for (let i = 0; i < 25; i++) {
      s = grade(s, 'easy', t)
      t = new Date(s.dueAt)
    }
    expect(s.difficulty!).toBeGreaterThanOrEqual(1)
    expect(s.box).toBe(MAX_BOX)
    expect(new Date(s.dueAt).getTime() - t.getTime()).toBeLessThanOrEqual(365 * 86_400_000)
  })
  it('picks up a card studied before FSRS from its box', () => {
    const legacy = { box: 3, dueAt: days(0), reps: 4, lapses: 0 }
    const next = grade(legacy, 'good', NOW)
    expect(next.stability!).toBeGreaterThan(7)
    expect(next.box).toBeGreaterThanOrEqual(3)
  })
})

describe('isDue / dueIds', () => {
  const states = {
    a: grade(newState(), 'good', NOW), // due in 3 days
    b: { ...newState(), box: 2, dueAt: days(-1) }, // overdue
  }
  it('treats unseen cards as due', () => {
    expect(isDue(undefined, NOW)).toBe(true)
  })
  it('respects the due date', () => {
    expect(isDue(states.a, NOW)).toBe(false)
    expect(isDue(states.a, new Date(days(3)))).toBe(true)
    expect(isDue(states.b, NOW)).toBe(true)
  })
  it('lists due ids: overdue first, then new, in deck order', () => {
    expect(dueIds(['a', 'b', 'c', 'd'], states, NOW)).toEqual(['b', 'c', 'd'])
  })
  it('limits the number of new cards', () => {
    expect(dueIds(['b', 'c', 'd', 'e'], states, NOW, 2)).toEqual(['b', 'c', 'd'])
  })
})

describe('summarize', () => {
  it('counts new, learning and mastered cards', () => {
    const states = {
      a: { ...newState(), box: 1, reps: 1 },
      b: { ...newState(), box: MAX_BOX, reps: 6 },
      d: { ...newState(), box: MASTERED_BOX, reps: 3 },
    }
    const out = summarize(['a', 'b', 'c', 'd'], states)
    expect(out).toEqual({ new: 1, learning: 1, mastered: 2 })
    expect(out.new + out.learning + out.mastered).toBe(4)
  })
})
