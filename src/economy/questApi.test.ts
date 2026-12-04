import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { claimQuest, fetchDailyQuests } from './questApi'

const db = (rpc: ReturnType<typeof vi.fn>) => ({ rpc }) as unknown as SupabaseClient

describe('quest api', () => {
  it('maps the quest rows', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [{ quest_id: 'lessons_1', target: 1, reward: 5, progress: 1, claimed: false }],
      error: null,
    })
    expect(await fetchDailyQuests(db(rpc))).toEqual([
      { id: 'lessons_1', target: 1, reward: 5, progress: 1, claimed: false },
    ])
  })

  it('returns null when refused, malformed or offline', async () => {
    expect(
      await fetchDailyQuests(
        db(vi.fn().mockResolvedValue({ data: null, error: { message: 'x' } })),
      ),
    ).toBeNull()
    expect(
      await fetchDailyQuests(db(vi.fn().mockResolvedValue({ data: [{}], error: null }))),
    ).toBeNull()
    expect(await fetchDailyQuests(db(vi.fn().mockRejectedValue(new Error('offline'))))).toBeNull()
  })

  it('claims and tells apart open, paid and failed', async () => {
    expect(
      await claimQuest(db(vi.fn().mockResolvedValue({ data: 25, error: null })), 'lessons_1'),
    ).toEqual({ ok: true, balance: 25 })
    const fail = (m: string) => db(vi.fn().mockResolvedValue({ data: null, error: { message: m } }))
    expect(await claimQuest(fail('quest_not_done'), 'lessons_3')).toEqual({
      ok: false,
      reason: 'open',
    })
    expect(await claimQuest(fail('already_claimed'), 'lessons_1')).toEqual({
      ok: false,
      reason: 'open',
    })
    expect(await claimQuest(fail('boom'), 'lessons_1')).toEqual({ ok: false, reason: 'failed' })
  })
})
