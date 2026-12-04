// Boxcoins and hearts. The server owns the balance (an append-only ledger) and the price list; the
// app only asks. Hearts themselves are per lesson (see lessonMachine), so buying one just spends coins.

import type { SupabaseClient } from '@supabase/supabase-js'

/** Hearts a lesson starts with (the number of mistakes you may make) are defined by the lesson flow. */
export { MAX_HEARTS } from '../course/lessonMachine'

/** Shown to the learner; the database has the same list (`pb_heart_price`) and is the one that charges. */
export const HEART_PRICES = { 1: 20, 3: 50 } as const
export type HeartPack = keyof typeof HEART_PRICES
export const HEART_PACKS: readonly HeartPack[] = [1, 3]

export type BuyResult = { ok: true; balance: number } | { ok: false; reason: 'short' | 'failed' }

/** Current balance; null when signed out, offline or refused. */
export async function fetchBoxcoins(db: SupabaseClient): Promise<number | null> {
  try {
    const { data, error } = await db.rpc('get_boxcoins')
    return !error && typeof data === 'number' ? data : null
  } catch {
    return null
  }
}

/** Spends coins on 1 or 3 hearts; resolves to the new balance. */
export async function buyHearts(db: SupabaseClient, count: HeartPack): Promise<BuyResult> {
  try {
    const { data, error } = await db.rpc('buy_hearts', { p_count: count })
    if (error) {
      return {
        ok: false,
        reason: error.message.includes('insufficient_boxcoins') ? 'short' : 'failed',
      }
    }
    return typeof data === 'number' ? { ok: true, balance: data } : { ok: false, reason: 'failed' }
  } catch {
    return { ok: false, reason: 'failed' }
  }
}
