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
  shared_streak: z.number().int(),
  gifted_today: z.boolean(),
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
  /** Days in a row both of you did a lesson. */
  sharedStreak: number
  giftedToday: boolean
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
      sharedStreak: r.shared_streak,
      giftedToday: r.gifted_today,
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

/** What a gift between friends moves (the database has the same number). */
export const GIFT_AMOUNT = 10

export type GiftResult =
  { ok: true; balance: number } | { ok: false; reason: 'short' | 'today' | 'failed' }

/** Sends 10 of your Boxcoins to a friend; one gift per friend per day. */
export async function sendGift(db: SupabaseClient, userId: string): Promise<GiftResult> {
  try {
    const { data, error } = await db.rpc('send_gift', { p_user: userId })
    if (error) {
      if (error.message.includes('insufficient_boxcoins')) return { ok: false, reason: 'short' }
      if (error.message.includes('gift_today')) return { ok: false, reason: 'today' }
      return { ok: false, reason: 'failed' }
    }
    return typeof data === 'number' ? { ok: true, balance: data } : { ok: false, reason: 'failed' }
  } catch {
    return { ok: false, reason: 'failed' }
  }
}

const giftRowSchema = z.object({ sender_name: z.string().nullable(), amount: z.number().int() })

export interface NewGift {
  from: string | null
  amount: number
}

/** Gifts not seen yet (asking marks them seen); empty on any failure. */
export async function fetchNewGifts(db: SupabaseClient): Promise<NewGift[]> {
  try {
    const { data, error } = await db.rpc('get_new_gifts')
    if (error) return []
    const rows = z.array(giftRowSchema).safeParse(data)
    return rows.success ? rows.data.map((r) => ({ from: r.sender_name, amount: r.amount })) : []
  } catch {
    return []
  }
}

const rankSchema = z.object({
  user_id: z.string(),
  display_name: z.string().nullable(),
  is_me: z.boolean(),
  lessons: z.number().int(),
  outfits: z.array(z.string()),
})

export interface RankingRow {
  id: string
  name: string | null
  isMe: boolean
  /** Lessons finished this week (Monday to Sunday). */
  lessons: number
  outfits: string[]
}

/** This week's ranking of you and your friends, best first; null when signed out, a guest, offline or refused. */
export async function fetchWeeklyRanking(db: SupabaseClient): Promise<RankingRow[] | null> {
  try {
    const { data, error } = await db.rpc('get_weekly_ranking')
    if (error) return null
    const rows = z.array(rankSchema).safeParse(data)
    if (!rows.success) return null
    return rows.data.map((r) => ({
      id: r.user_id,
      name: r.display_name,
      isMe: r.is_me,
      lessons: r.lessons,
      outfits: r.outfits,
    }))
  } catch {
    return null
  }
}

const streakSchema = z.array(
  z.object({ streak: z.number().int(), last_active: z.string().nullable() }),
)

/** The signed-in user's day streak as the server counts it; null when signed out, offline or refused. */
export async function fetchMyStreak(
  db: SupabaseClient,
): Promise<{ streak: number; lastActive: string | null } | null> {
  try {
    const { data, error } = await db.rpc('get_my_streak')
    if (error) return null
    const rows = streakSchema.safeParse(data)
    const row = rows.success ? rows.data[0] : undefined
    return row ? { streak: row.streak, lastActive: row.last_active } : null
  } catch {
    return null
  }
}
