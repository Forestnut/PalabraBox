// Owner-only test shortcuts. The database decides who is an admin (profiles.is_admin, which clients
// cannot write) and every admin_* function refuses everyone else, so hiding the buttons is only a
// convenience: switch the tools off by setting is_admin = false.

import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

/** True only for a signed-in user whose profile carries the admin flag. */
export async function fetchIsAdmin(db: SupabaseClient): Promise<boolean> {
  try {
    const { data, error } = await db.rpc('is_admin')
    return !error && data === true
  } catch {
    return false
  }
}

async function call<T>(
  db: SupabaseClient,
  fn: string,
  args?: Record<string, string>,
): Promise<T | null> {
  try {
    const { data, error } = await db.rpc(fn, args)
    return error ? null : (data as T)
  } catch {
    return null
  }
}

/** A perfect run of one lesson; resolves to false when the server refused or failed. */
export async function adminCompleteLesson(db: SupabaseClient, lessonId: string): Promise<boolean> {
  return (await call(db, 'admin_complete_lesson', { p_lesson_id: lessonId })) !== null
}

/** A perfect run of every lesson of a unit; resolves to how many were completed (null on failure). */
export function adminCompleteUnit(db: SupabaseClient, unitId: string): Promise<number | null> {
  return call<number>(db, 'admin_complete_unit', { p_unit_id: unitId })
}

/** Takes a completion of one lesson back (its stamp and coins); resolves to false when refused or failed. */
export async function adminUndoLesson(db: SupabaseClient, lessonId: string): Promise<boolean> {
  try {
    const { error } = await db.rpc('admin_undo_lesson', { p_lesson_id: lessonId })
    return !error
  } catch {
    return false
  }
}

/** Takes back every lesson of a unit; resolves to how many were undone (null on failure). */
export function adminUndoUnit(db: SupabaseClient, unitId: string): Promise<number | null> {
  return call<number>(db, 'admin_undo_unit', { p_unit_id: unitId })
}

/** Forgets the admin's own progress, tape and coins. */
export async function adminResetMyProgress(db: SupabaseClient): Promise<boolean> {
  try {
    const { error } = await db.rpc('admin_reset_my_progress')
    return !error
  } catch {
    return false
  }
}

export type AppRole = 'user' | 'admin'

const userRowSchema = z.object({
  user_id: z.string(),
  email: z.string().nullable(),
  display_name: z.string().nullable(),
  role: z.enum(['user', 'admin']),
  providers: z.string(),
  created_at: z.string(),
  last_sign_in_at: z.string().nullable(),
  lessons_done: z.number().int(),
  boxcoins: z.number().int(),
})

export interface AdminUser {
  id: string
  email: string | null
  displayName: string | null
  role: AppRole
  providers: string
  createdAt: string
  lastSignInAt: string | null
  lessonsDone: number
  boxcoins: number
}

/** Every user with their role and a little activity; null when the server refused or failed. */
export async function fetchAdminUsers(db: SupabaseClient): Promise<AdminUser[] | null> {
  try {
    const { data, error } = await db.rpc('admin_list_users')
    if (error) return null
    const rows = z.array(userRowSchema).safeParse(data)
    if (!rows.success) return null
    return rows.data.map((r) => ({
      id: r.user_id,
      email: r.email,
      displayName: r.display_name,
      role: r.role,
      providers: r.providers,
      createdAt: r.created_at,
      lastSignInAt: r.last_sign_in_at,
      lessonsDone: r.lessons_done,
      boxcoins: r.boxcoins,
    }))
  } catch {
    return null
  }
}

/** Promote or demote someone else (the server refuses changing your own role). */
export async function setUserRole(
  db: SupabaseClient,
  userId: string,
  role: AppRole,
): Promise<boolean> {
  try {
    const { error } = await db.rpc('admin_set_role', { p_user_id: userId, p_role: role })
    return !error
  } catch {
    return false
  }
}
