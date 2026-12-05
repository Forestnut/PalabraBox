import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  fetchFriendCode,
  fetchFriends,
  fetchMyStreak,
  fetchNewGifts,
  fetchWeeklyRanking,
  respondFriendRequest,
  sendFriendRequest,
  sendGift,
} from './friendsApi'

const db = (rpc: ReturnType<typeof vi.fn>) => ({ rpc }) as unknown as SupabaseClient
const fail = (message: string) => db(vi.fn().mockResolvedValue({ data: null, error: { message } }))

describe('friends api', () => {
  it('maps friends and requests', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [
        {
          user_id: 'u2',
          display_name: null,
          relation: 'friend',
          streak: 3,
          lessons: 7,
          gold: 2,
          outfits: ['crown'],
          shared_streak: 4,
          gifted_today: true,
        },
      ],
      error: null,
    })
    expect(await fetchFriends(db(rpc))).toEqual([
      {
        id: 'u2',
        name: null,
        relation: 'friend',
        streak: 3,
        lessons: 7,
        gold: 2,
        outfits: ['crown'],
        sharedStreak: 4,
        giftedToday: true,
      },
    ])
  })

  it('returns null when refused, malformed or offline', async () => {
    expect(await fetchFriends(fail('account required'))).toBeNull()
    expect(
      await fetchFriends(db(vi.fn().mockResolvedValue({ data: [{ relation: 'x' }], error: null }))),
    ).toBeNull()
    expect(await fetchFriends(db(vi.fn().mockRejectedValue(new Error('offline'))))).toBeNull()
  })

  it('reads the friend code', async () => {
    expect(
      await fetchFriendCode(db(vi.fn().mockResolvedValue({ data: 'ABCD2345', error: null }))),
    ).toBe('ABCD2345')
    expect(await fetchFriendCode(fail('x'))).toBeNull()
  })

  it('tells the request errors apart', async () => {
    expect(await sendFriendRequest(fail('unknown_code'), 'x')).toEqual({
      ok: false,
      reason: 'unknown_code',
    })
    expect(await sendFriendRequest(fail('that is you'), 'x')).toEqual({ ok: false, reason: 'self' })
    expect(await sendFriendRequest(fail('already_connected'), 'x')).toEqual({
      ok: false,
      reason: 'connected',
    })
    expect(await sendFriendRequest(fail('too_many'), 'x')).toEqual({
      ok: false,
      reason: 'too_many',
    })
    expect(await sendFriendRequest(fail('boom'), 'x')).toEqual({ ok: false, reason: 'failed' })
    const rpc = vi.fn().mockResolvedValue({ data: null, error: null })
    expect(await respondFriendRequest(db(rpc), 'u2', true)).toEqual({ ok: true })
    expect(rpc).toHaveBeenCalledWith('respond_friend_request', { p_user: 'u2', p_accept: true })
  })

  it('sends gifts and tells the errors apart', async () => {
    expect(await sendGift(db(vi.fn().mockResolvedValue({ data: 15, error: null })), 'u2')).toEqual({
      ok: true,
      balance: 15,
    })
    expect(await sendGift(fail('insufficient_boxcoins'), 'u2')).toEqual({
      ok: false,
      reason: 'short',
    })
    expect(await sendGift(fail('gift_today'), 'u2')).toEqual({ ok: false, reason: 'today' })
    expect(await sendGift(fail('boom'), 'u2')).toEqual({ ok: false, reason: 'failed' })
  })

  it('reads new gifts and shrugs off failures', async () => {
    const rpc = vi
      .fn()
      .mockResolvedValue({ data: [{ sender_name: 'Ola', amount: 10 }], error: null })
    expect(await fetchNewGifts(db(rpc))).toEqual([{ from: 'Ola', amount: 10 }])
    expect(await fetchNewGifts(fail('x'))).toEqual([])
  })
})

describe('weekly ranking', () => {
  it('maps the rows and returns null on failure', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [{ user_id: 'u1', display_name: 'Ola', is_me: true, lessons: 4, outfits: ['cap'] }],
      error: null,
    })
    expect(await fetchWeeklyRanking(db(rpc))).toEqual([
      { id: 'u1', name: 'Ola', isMe: true, lessons: 4, outfits: ['cap'] },
    ])
    expect(await fetchWeeklyRanking(fail('account required'))).toBeNull()
    expect(
      await fetchWeeklyRanking(
        db(vi.fn().mockResolvedValue({ data: [{ lessons: 'x' }], error: null })),
      ),
    ).toBeNull()
  })
})

describe('fetchMyStreak', () => {
  it('reads the server streak', async () => {
    const rpc = vi
      .fn()
      .mockResolvedValue({ data: [{ streak: 4, last_active: '2026-12-05' }], error: null })
    expect(await fetchMyStreak(db(rpc))).toEqual({ streak: 4, lastActive: '2026-12-05' })
    expect(rpc).toHaveBeenCalledWith('get_my_streak')
  })

  it('is null when the call fails or the payload is malformed', async () => {
    expect(
      await fetchMyStreak(db(vi.fn().mockResolvedValue({ data: null, error: { message: 'x' } }))),
    ).toBeNull()
    expect(
      await fetchMyStreak(db(vi.fn().mockResolvedValue({ data: [{ streak: 'x' }], error: null }))),
    ).toBeNull()
  })
})
