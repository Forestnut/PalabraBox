import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  adminCompleteLesson,
  adminCompleteUnit,
  adminResetMyProgress,
  fetchIsAdmin,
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

  it('reset the own progress', async () => {
    const rpc = ok(null)
    expect(await adminResetMyProgress(dbWith(rpc))).toBe(true)
    expect(rpc).toHaveBeenCalledWith('admin_reset_my_progress')
    expect(await adminResetMyProgress(dbWith(refused()))).toBe(false)
  })
})
