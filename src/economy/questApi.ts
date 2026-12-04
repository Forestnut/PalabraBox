// Daily quests ("finish N lessons today"). The server counts the lessons and pays; the app only asks.

import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

const rowSchema = z.object({
  quest_id: z.string(),
  target: z.number().int(),
  reward: z.number().int(),
  progress: z.number().int(),
  claimed: z.boolean(),
})

export interface DailyQuest {
  id: string
  target: number
  reward: number
  progress: number
  claimed: boolean
}

export type ClaimResult = { ok: true; balance: number } | { ok: false; reason: 'open' | 'failed' }

/** Today's quests in order; null when signed out, offline or refused. */
export async function fetchDailyQuests(db: SupabaseClient): Promise<DailyQuest[] | null> {
  try {
    const { data, error } = await db.rpc('get_daily_quests')
    if (error) return null
    const rows = z.array(rowSchema).safeParse(data)
    if (!rows.success) return null
    return rows.data.map((r) => ({
      id: r.quest_id,
      target: r.target,
      reward: r.reward,
      progress: r.progress,
      claimed: r.claimed,
    }))
  } catch {
    return null
  }
}

/** Collects a finished quest's coins; 'open' means the server says it is not finished (or already paid). */
export async function claimQuest(db: SupabaseClient, id: string): Promise<ClaimResult> {
  try {
    const { data, error } = await db.rpc('claim_quest', { p_quest_id: id })
    if (error) {
      const open =
        error.message.includes('quest_not_done') || error.message.includes('already_claimed')
      return { ok: false, reason: open ? 'open' : 'failed' }
    }
    return typeof data === 'number' ? { ok: true, balance: data } : { ok: false, reason: 'failed' }
  } catch {
    return { ok: false, reason: 'failed' }
  }
}
