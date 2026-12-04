import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  fetchFriendCode,
  fetchFriends,
  respondFriendRequest,
  sendFriendRequest,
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
})
