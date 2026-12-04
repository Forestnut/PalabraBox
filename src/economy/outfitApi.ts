// What Boxik owns and wears. Reads and writes go through RPCs; the server prices and validates.

import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

const rowSchema = z.object({ outfit_id: z.string(), slot: z.string(), equipped: z.boolean() })

export interface OwnedOutfit {
  id: string
  equipped: boolean
}

export type OutfitResult =
  { ok: true; balance?: number } | { ok: false; reason: 'short' | 'owned' | 'failed' }

/** Everything the person owns; null when signed out, offline or refused. */
export async function fetchMyOutfits(db: SupabaseClient): Promise<OwnedOutfit[] | null> {
  try {
    const { data, error } = await db.rpc('get_my_outfits')
    if (error) return null
    const rows = z.array(rowSchema).safeParse(data)
    return rows.success ? rows.data.map((r) => ({ id: r.outfit_id, equipped: r.equipped })) : null
  } catch {
    return null
  }
}

/** Buys an outfit (it is worn straight away); resolves to the new balance. */
export async function buyOutfit(db: SupabaseClient, id: string): Promise<OutfitResult> {
  try {
    const { data, error } = await db.rpc('buy_outfit', { p_outfit_id: id })
    if (error) {
      if (error.message.includes('insufficient_boxcoins')) return { ok: false, reason: 'short' }
      if (error.message.includes('already_owned')) return { ok: false, reason: 'owned' }
      return { ok: false, reason: 'failed' }
    }
    return { ok: true, balance: typeof data === 'number' ? data : undefined }
  } catch {
    return { ok: false, reason: 'failed' }
  }
}

/** Puts an owned outfit on (replacing the one in its slot) or takes it off. */
export async function equipOutfit(db: SupabaseClient, id: string, on: boolean): Promise<boolean> {
  try {
    const { error } = await db.rpc('equip_outfit', { p_outfit_id: id, p_on: on })
    return !error
  } catch {
    return false
  }
}
