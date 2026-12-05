import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { syncMistakes } from './mistakesSync'

const db = (rpc: unknown) => ({ rpc }) as unknown as SupabaseClient

describe('syncMistakes', () => {
  it('sends mistakes and fixes and maps the rows back', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [{ id: 'x', lesson_id: 'l9', course: 'pl-es', at: '2026-12-05T10:00:00Z' }],
      error: null,
    })
    const out = await syncMistakes(
      db(rpc),
      { y: { lessonId: 'l1', course: 'pl-es', at: '2026-12-05T09:00:00Z' } },
      { z: '2026-12-05T09:30:00Z' },
    )
    expect(rpc).toHaveBeenCalledWith('sync_mistakes', {
      p_missed: [{ id: 'y', course: 'pl-es', at: '2026-12-05T09:00:00Z' }],
      p_cleared: [{ id: 'z', at: '2026-12-05T09:30:00Z' }],
    })
    expect(out).toEqual({ x: { lessonId: 'l9', course: 'pl-es', at: '2026-12-05T10:00:00Z' } })
  })

  it('is null when the call fails or the rows are malformed', async () => {
    expect(
      await syncMistakes(
        db(vi.fn().mockResolvedValue({ data: null, error: { message: 'x' } })),
        {},
        {},
      ),
    ).toBeNull()
    expect(
      await syncMistakes(db(vi.fn().mockResolvedValue({ data: [{ id: 1 }], error: null })), {}, {}),
    ).toBeNull()
    expect(
      await syncMistakes(db(vi.fn().mockRejectedValue(new Error('offline'))), {}, {}),
    ).toBeNull()
  })
})
