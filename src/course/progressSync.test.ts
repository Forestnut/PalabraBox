import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { importItems, mergeProgress, reportLesson, stampFor, syncProgress } from './progressSync'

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

const fakeDb = (rpc: ReturnType<typeof vi.fn>, rows: unknown[] = []) =>
  ({
    rpc,
    from: () => ({ select: () => Promise.resolve({ data: rows, error: null }) }),
  }) as unknown as SupabaseClient

describe('reportLesson', () => {
  const verdict = {
    stamp: 'silver',
    accuracy: 0.8,
    correct: 8,
    total: 10,
    coins_awarded: 10,
    first_completion: true,
  }

  it('sends the first answers and returns the server verdict', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: verdict, error: null })
    const answers = [{ exercise_id: 'e1', answer: 'hello there' }]
    expect(await reportLesson(fakeDb(rpc), 'l1', answers)).toEqual(verdict)
    expect(rpc).toHaveBeenCalledWith('complete_lesson', { p_lesson_id: 'l1', p_answers: answers })
  })

  it('returns null when the call fails or the reply is not a verdict', async () => {
    expect(
      await reportLesson(
        fakeDb(vi.fn().mockResolvedValue({ data: null, error: { message: 'x' } })),
        'l1',
        [],
      ),
    ).toBeNull()
    expect(
      await reportLesson(
        fakeDb(vi.fn().mockResolvedValue({ data: { stamp: 'platinum' }, error: null })),
        'l1',
        [],
      ),
    ).toBeNull()
    expect(
      await reportLesson(fakeDb(vi.fn().mockRejectedValue(new Error('offline'))), 'l1', []),
    ).toBeNull()
  })
})

describe('syncProgress', () => {
  const local = {
    a: { bestAccuracy: 0.9, completions: 1, lastCompletedAt: '2026-12-02T10:00:00Z' },
    b: { bestAccuracy: 0.5, completions: 1, lastCompletedAt: '2026-12-02T10:00:00Z' },
  }

  it('imports lessons the server does not know, as guest progress', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: 2, error: null })
    const merged = await syncProgress(fakeDb(rpc), local)
    expect(Object.keys(merged ?? {}).sort()).toEqual(['a', 'b'])
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledWith('import_guest_progress', {
      p_items: [
        { lesson_id: 'a', accuracy: 0.9 },
        { lesson_id: 'b', accuracy: 0.5 },
      ],
    })
  })

  it('holds back lessons whose verified report is still queued, but keeps them locally', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: 1, error: null })
    const merged = await syncProgress(fakeDb(rpc), local, new Set(['a']))
    expect(Object.keys(merged ?? {}).sort()).toEqual(['a', 'b'])
    expect(rpc).toHaveBeenCalledWith('import_guest_progress', {
      p_items: [{ lesson_id: 'b', accuracy: 0.5 }],
    })
  })

  it('imports nothing when the server already has every lesson', async () => {
    const rpc = vi.fn()
    const rows = ['a', 'b'].map((id) => ({
      lesson_id: id,
      best_accuracy: 1,
      completions: 1,
      last_completed_at: '2026-12-02T10:00:00Z',
    }))
    await syncProgress(fakeDb(rpc, rows), local)
    expect(rpc).not.toHaveBeenCalled()
  })

  it('sends at most 300 lessons per call', async () => {
    const many = Object.fromEntries(Array.from({ length: 301 }, (_, i) => [`l${i}`, local.a]))
    const rpc = vi.fn().mockResolvedValue({ data: 1, error: null })
    await syncProgress(fakeDb(rpc), many)
    expect(rpc).toHaveBeenCalledTimes(2)
    expect(rpc.mock.calls[0][1].p_items).toHaveLength(300)
    expect(rpc.mock.calls[1][1].p_items).toHaveLength(1)
    expect(importItems(many, ['l0'])).toEqual([{ lesson_id: 'l0', accuracy: 0.9 }])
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
