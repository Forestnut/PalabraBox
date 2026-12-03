// Owner-only test shortcuts. The database decides who is an admin (profiles.is_admin, which clients
// cannot write) and every admin_* function refuses everyone else, so hiding the buttons is only a
// convenience: switch the tools off by setting is_admin = false.

import type { SupabaseClient } from '@supabase/supabase-js'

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

/** Forgets the admin's own progress, tape and coins. */
export async function adminResetMyProgress(db: SupabaseClient): Promise<boolean> {
  try {
    const { error } = await db.rpc('admin_reset_my_progress')
    return !error
  } catch {
    return false
  }
}
