// Friends by friend code. The server decides who may see what: a friend shows their name, worn
// outfits, streak, lessons and gold stamps, never an e-mail or a balance.

import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

const rowSchema = z.object({
  user_id: z.string(),
  display_name: z.string().nullable(),
  relation: z.enum(['friend', 'incoming', 'outgoing']),
  streak: z.number().int(),
  lessons: z.number().int(),
  gold: z.number().int(),
  outfits: z.array(z.string()),
})

export type FriendRelation = 'friend' | 'incoming' | 'outgoing'

export interface Friend {
  id: string
  name: string | null
  relation: FriendRelation
  streak: number
  lessons: number
  gold: number
  outfits: string[]
}

export type FriendsError = 'unknown_code' | 'self' | 'connected' | 'too_many' | 'failed'
export type FriendsResult = { ok: true } | { ok: false; reason: FriendsError }

/** Friends and open requests; null when signed out, a guest, offline or refused. */
export async function fetchFriends(db: SupabaseClient): Promise<Friend[] | null> {
  try {
    const { data, error } = await db.rpc('get_friends')
    if (error) return null
    const rows = z.array(rowSchema).safeParse(data)
    if (!rows.success) return null
    return rows.data.map((r) => ({
      id: r.user_id,
      name: r.display_name,
      relation: r.relation,
      streak: r.streak,
      lessons: r.lessons,
      gold: r.gold,
      outfits: r.outfits,
    }))
  } catch {
    return null
  }
}

export async function fetchFriendCode(db: SupabaseClient): Promise<string | null> {
  try {
    const { data, error } = await db.rpc('get_my_friend_code')
    return !error && typeof data === 'string' ? data : null
  } catch {
    return null
  }
}

function reasonOf(message: string): FriendsError {
  if (message.includes('unknown_code')) return 'unknown_code'
  if (message.includes('that is you')) return 'self'
  if (message.includes('already_connected')) return 'connected'
  if (message.includes('too_many')) return 'too_many'
  return 'failed'
}

async function run(
  db: SupabaseClient,
  fn: string,
  args: Record<string, unknown>,
): Promise<FriendsResult> {
  try {
    const { error } = await db.rpc(fn, args)
    return error ? { ok: false, reason: reasonOf(error.message) } : { ok: true }
  } catch {
    return { ok: false, reason: 'failed' }
  }
}

export const sendFriendRequest = (db: SupabaseClient, code: string) =>
  run(db, 'send_friend_request', { p_code: code })

export const respondFriendRequest = (db: SupabaseClient, userId: string, accept: boolean) =>
  run(db, 'respond_friend_request', { p_user: userId, p_accept: accept })

export const removeFriend = (db: SupabaseClient, userId: string) =>
  run(db, 'remove_friend', { p_user: userId })
