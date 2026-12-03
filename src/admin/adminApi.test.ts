import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  adminCompleteLesson,
  adminCompleteUnit,
  adminResetMyProgress,
  adminUndoLesson,
  adminUndoUnit,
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

  it('complete a unit and report how many lessons', async () => {
    const rpc = ok(5)
    expect(await adminCompleteUnit(dbWith(rpc), 'u1')).toBe(5)
    expect(rpc).toHaveBeenCalledWith('admin_complete_unit', { p_unit_id: 'u1' })
    expect(await adminCompleteUnit(dbWith(offline()), 'u1')).toBeNull()
  })

  it('take a lesson or a unit back', async () => {
    const rpc = ok(null)
    expect(await adminUndoLesson(dbWith(rpc), 'l1')).toBe(true)
    expect(rpc).toHaveBeenCalledWith('admin_undo_lesson', { p_lesson_id: 'l1' })
    expect(await adminUndoLesson(dbWith(refused()), 'l1')).toBe(false)
    const unit = ok(4)
    expect(await adminUndoUnit(dbWith(unit), 'u1')).toBe(4)
    expect(unit).toHaveBeenCalledWith('admin_undo_unit', { p_unit_id: 'u1' })
    expect(await adminUndoUnit(dbWith(offline()), 'u1')).toBeNull()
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

  it('lists users with their role', async () => {
    const rpc = ok([row])
    expect(await fetchAdminUsers(dbWith(rpc))).toEqual([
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
    ])
    expect(rpc).toHaveBeenCalledWith('admin_list_users')
  })

  it('returns null when refused or when the reply has an unknown role', async () => {
    expect(await fetchAdminUsers(dbWith(refused()))).toBeNull()
    expect(await fetchAdminUsers(dbWith(ok([{ ...row, role: 'root' }])))).toBeNull()
    expect(await fetchAdminUsers(dbWith(offline()))).toBeNull()
  })

  it('changes a role through the server', async () => {
    const rpc = ok(null)
    expect(await setUserRole(dbWith(rpc), 'u2', 'user')).toBe(true)
    expect(rpc).toHaveBeenCalledWith('admin_set_role', { p_user_id: 'u2', p_role: 'user' })
    expect(await setUserRole(dbWith(refused()), 'u2', 'user')).toBe(false)
  })
})
