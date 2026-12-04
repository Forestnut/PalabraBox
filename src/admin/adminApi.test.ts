import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  adminCompleteLesson,
  adminGrantBoxcoins,
  adminSetOutfit,
  fetchAdminUserOutfits,
  adminCompleteThrough,
  adminResetMyProgress,
  adminUndoFrom,
  fetchAdminUsers,
  fetchIsAdmin,
  setUserRole,
} from './adminApi'

const dbWith = (rpc: ReturnType<typeof vi.fn>) => ({ rpc }) as unknown as SupabaseClient
const ok = (data: unknown) => vi.fn().mockResolvedValue({ data, error: null })
const refused = () => vi.fn().mockResolvedValue({ data: null, error: { message: 'admin only' } })
const offline = () => vi.fn().mockRejectedValue(new Error('offline'))

describe('fetchIsAdmin', () => {
  it('is true only when the server says so', async () => {
    expect(await fetchIsAdmin(dbWith(ok(true)))).toBe(true)
    expect(await fetchIsAdmin(dbWith(ok(false)))).toBe(false)
    expect(await fetchIsAdmin(dbWith(ok(null)))).toBe(false)
  })
  it('is false when the call fails', async () => {
    expect(await fetchIsAdmin(dbWith(refused()))).toBe(false)
    expect(await fetchIsAdmin(dbWith(offline()))).toBe(false)
  })
})

describe('admin shortcuts', () => {
  it('complete a lesson through the admin function', async () => {
    const rpc = ok({ stamp: 'gold' })
    expect(await adminCompleteLesson(dbWith(rpc), 'l1')).toBe(true)
    expect(rpc).toHaveBeenCalledWith('admin_complete_lesson', { p_lesson_id: 'l1' })
    expect(await adminCompleteLesson(dbWith(refused()), 'l1')).toBe(false)
  })

  it('complete through a lesson and report how many were completed', async () => {
    const rpc = ok(5)
    expect(await adminCompleteThrough(dbWith(rpc), 'l9')).toBe(5)
    expect(rpc).toHaveBeenCalledWith('admin_complete_through', { p_lesson_id: 'l9' })
    expect(await adminCompleteThrough(dbWith(offline()), 'l9')).toBeNull()
    expect(await adminCompleteThrough(dbWith(refused()), 'l9')).toBeNull()
  })

  it('take a lesson and everything after it back', async () => {
    const rpc = ok(4)
    expect(await adminUndoFrom(dbWith(rpc), 'l2')).toBe(4)
    expect(rpc).toHaveBeenCalledWith('admin_undo_from', { p_lesson_id: 'l2' })
    expect(await adminUndoFrom(dbWith(offline()), 'l2')).toBeNull()
    expect(await adminUndoFrom(dbWith(refused()), 'l2')).toBeNull()
  })

  it('reset the own progress', async () => {
    const rpc = ok(null)
    expect(await adminResetMyProgress(dbWith(rpc))).toBe(true)
    expect(rpc).toHaveBeenCalledWith('admin_reset_my_progress')
    expect(await adminResetMyProgress(dbWith(refused()))).toBe(false)
  })
})

describe('user management', () => {
  const row = {
    user_id: 'u1',
    email: 'a@b.c',
    display_name: null,
    role: 'admin',
    providers: 'google',
    created_at: '2026-12-02T10:00:00Z',
    last_sign_in_at: null,
    lessons_done: 4,
    boxcoins: 40,
  }

  it('searches users page by page', async () => {
    const rpc = ok([{ ...row, total: 41 }])
    expect(await fetchAdminUsers(dbWith(rpc), 'ola', 20, 10)).toEqual({
      total: 41,
      users: [
        {
          id: 'u1',
          email: 'a@b.c',
          displayName: null,
          role: 'admin',
          providers: 'google',
          createdAt: '2026-12-02T10:00:00Z',
          lastSignInAt: null,
          lessonsDone: 4,
          boxcoins: 40,
        },
      ],
    })
    expect(rpc).toHaveBeenCalledWith('admin_search_users', {
      p_query: 'ola',
      p_limit: 10,
      p_offset: 20,
    })
    expect(await fetchAdminUsers(dbWith(ok([])))).toEqual({ users: [], total: 0 })
  })

  it('returns null when refused or when the reply has an unknown role', async () => {
    expect(await fetchAdminUsers(dbWith(refused()))).toBeNull()
    expect(await fetchAdminUsers(dbWith(ok([{ ...row, total: 1, role: 'root' }])))).toBeNull()
    expect(await fetchAdminUsers(dbWith(offline()))).toBeNull()
  })

  it('changes a role through the server', async () => {
    const rpc = ok(null)
    expect(await setUserRole(dbWith(rpc), 'u2', 'user')).toBe(true)
    expect(rpc).toHaveBeenCalledWith('admin_set_role', { p_user_id: 'u2', p_role: 'user' })
    expect(await setUserRole(dbWith(refused()), 'u2', 'user')).toBe(false)
  })
})

describe('shop and coin tools', () => {
  it('grants coins and returns the balance', async () => {
    const rpc = ok(120)
    expect(await adminGrantBoxcoins(dbWith(rpc), 'u1', 20)).toBe(120)
    expect(rpc).toHaveBeenCalledWith('admin_grant_boxcoins', { p_user_id: 'u1', p_amount: 20 })
    expect(await adminGrantBoxcoins(dbWith(refused()), 'u1', -500)).toBeNull()
  })

  it('lists and changes owned outfits', async () => {
    expect(await fetchAdminUserOutfits(dbWith(ok(['crown', 'cap'])), 'u1')).toEqual([
      'crown',
      'cap',
    ])
    expect(await fetchAdminUserOutfits(dbWith(ok([1])), 'u1')).toBeNull()
    expect(await fetchAdminUserOutfits(dbWith(refused()), 'u1')).toBeNull()
    const rpc = ok(null)
    expect(await adminSetOutfit(dbWith(rpc), 'u1', 'crown', true)).toBe(true)
    expect(rpc).toHaveBeenCalledWith('admin_set_outfit', {
      p_user_id: 'u1',
      p_outfit_id: 'crown',
      p_owned: true,
    })
    expect(await adminSetOutfit(dbWith(offline()), 'u1', 'crown', false)).toBe(false)
  })
})
