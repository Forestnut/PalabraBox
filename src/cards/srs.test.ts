import { describe, expect, it } from 'vitest'
import {
  INTERVAL_DAYS,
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

describe('grade', () => {
  it('moves a new card to box 1 on "good", due tomorrow', () => {
    const s = grade(newState(), 'good', NOW)
    expect(s.box).toBe(1)
    expect(s.dueAt).toBe(days(INTERVAL_DAYS[1]))
    expect(s.reps).toBe(1)
    expect(s.lapses).toBe(0)
  })
  it('"easy" skips ahead: a new card is mastered at once, a learning one jumps two boxes', () => {
    expect(grade(newState(), 'easy', NOW).box).toBe(MASTERED_BOX)
    expect(grade({ ...newState(), box: 3 }, 'easy', NOW).box).toBe(5)
  })
  it('previews the next interval for each answer', () => {
    expect(nextIntervalDays(undefined, 'again', NOW)).toBe(0)
    expect(nextIntervalDays(undefined, 'good', NOW)).toBe(1)
    expect(nextIntervalDays(undefined, 'easy', NOW)).toBe(7)
  })
  it('never goes above the top box', () => {
    const top = { ...newState(), box: MAX_BOX }
    expect(grade(top, 'easy', NOW).box).toBe(MAX_BOX)
    expect(grade(top, 'good', NOW).box).toBe(MAX_BOX)
  })
  it('"again" drops to box 0, counts a lapse and stays due now', () => {
    const s = grade({ ...newState(), box: 3, reps: 4 }, 'again', NOW)
    expect(s.box).toBe(0)
    expect(s.lapses).toBe(1)
    expect(s.dueAt).toBe(NOW.toISOString())
  })
})

describe('isDue / dueIds', () => {
  const states = {
    a: grade(newState(), 'good', NOW), // due in 1 day
    b: { ...newState(), box: 2, dueAt: days(-1) }, // overdue
  }
  it('treats unseen cards as due', () => {
    expect(isDue(undefined, NOW)).toBe(true)
  })
  it('respects the due date', () => {
    expect(isDue(states.a, NOW)).toBe(false)
    expect(isDue(states.a, new Date(days(1)))).toBe(true)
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
