import { describe, expect, it } from 'vitest'
import { mergeProgress, resultsFor, stampFor } from './progressSync'

describe('stampFor', () => {
  it('mirrors the server thresholds', () => {
    expect(stampFor(1)).toBe('gold')
    expect(stampFor(0.95)).toBe('gold')
    expect(stampFor(0.949)).toBe('silver')
    expect(stampFor(0.8)).toBe('silver')
    expect(stampFor(0.79)).toBe('bronze')
    expect(stampFor(0)).toBe('bronze')
  })
})

describe('resultsFor', () => {
  it('sends first-try counts', () => {
    expect(resultsFor({ total: 10, firstTryCorrect: 7 })).toEqual({ correct: 7, total: 10 })
  })
  it('turns a lesson without playable exercises into a valid result', () => {
    expect(resultsFor({ total: 0, firstTryCorrect: 0 })).toEqual({ correct: 1, total: 1 })
  })
})

describe('mergeProgress', () => {
  const local = {
    a: { bestAccuracy: 0.9, completions: 2, lastCompletedAt: '2026-12-02T10:00:00Z' },
    b: { bestAccuracy: 0.6, completions: 1, lastCompletedAt: '2026-12-01T10:00:00Z' },
  }

  it('takes the best of both sides and lists lessons the server does not know', () => {
    const { merged, toPush } = mergeProgress(local, [
      {
        lesson_id: 'a',
        best_accuracy: 1,
        completions: 1,
        last_completed_at: '2026-12-03T10:00:00Z',
      },
      {
        lesson_id: 'c',
        best_accuracy: 0.8,
        completions: 4,
        last_completed_at: '2026-11-30T10:00:00Z',
      },
    ])
    expect(merged.a).toEqual({
      bestAccuracy: 1,
      completions: 2,
      lastCompletedAt: '2026-12-03T10:00:00Z',
    })
    expect(merged.c).toEqual({
      bestAccuracy: 0.8,
      completions: 4,
      lastCompletedAt: '2026-11-30T10:00:00Z',
    })
    expect(Object.keys(merged).sort()).toEqual(['a', 'b', 'c'])
    expect(toPush).toEqual(['b'])
  })

  it('pushes everything when the server has nothing yet', () => {
    expect(mergeProgress(local, []).toPush.sort()).toEqual(['a', 'b'])
  })
})
