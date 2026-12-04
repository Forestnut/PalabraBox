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
  args?: Record<string, string | number | boolean>,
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

/** A perfect run of this lesson and every earlier one still open, in one call; resolves to how many were completed (null on failure). */
export function adminCompleteThrough(db: SupabaseClient, lessonId: string): Promise<number | null> {
  return call<number>(db, 'admin_complete_through', { p_lesson_id: lessonId })
}

/** Takes this lesson and every later one back (the path is linear); resolves to how many were undone (null on failure). */
export function adminUndoFrom(db: SupabaseClient, lessonId: string): Promise<number | null> {
  return call<number>(db, 'admin_undo_from', { p_lesson_id: lessonId })
}

/** Forgets the admin's own progress, streak and coins. */
export async function adminResetMyProgress(db: SupabaseClient): Promise<boolean> {
  try {
    const { error } = await db.rpc('admin_reset_my_progress')
    return !error
  } catch {
    return false
  }
}

/** Gives (or with a negative amount takes) Boxcoins; resolves to the new balance, null when refused. */
export function adminGrantBoxcoins(
  db: SupabaseClient,
  userId: string,
  amount: number,
): Promise<number | null> {
  return call<number>(db, 'admin_grant_boxcoins', { p_user_id: userId, p_amount: amount })
}

/** The outfit ids a user owns; null when refused or failed. */
export async function fetchAdminUserOutfits(
  db: SupabaseClient,
  userId: string,
): Promise<string[] | null> {
  const rows = await call<unknown>(db, 'admin_user_outfits', { p_user_id: userId })
  const parsed = z.array(z.string()).safeParse(rows)
  return parsed.success ? parsed.data : null
}

/** Gives a user an outfit for free, or takes it back. */
export async function adminSetOutfit(
  db: SupabaseClient,
  userId: string,
  outfitId: string,
  owned: boolean,
): Promise<boolean> {
  try {
    const { error } = await db.rpc('admin_set_outfit', {
      p_user_id: userId,
      p_outfit_id: outfitId,
      p_owned: owned,
    })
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
  total: z.coerce.number().int(),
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

export const ADMIN_PAGE_SIZE = 20

export interface AdminUsersPage {
  users: AdminUser[]
  /** How many users match the search in all, not just on this page. */
  total: number
}

/** One page of users matching the name or e-mail (empty = everyone); null when the server refused or failed. */
export async function fetchAdminUsers(
  db: SupabaseClient,
  query = '',
  offset = 0,
  limit = ADMIN_PAGE_SIZE,
): Promise<AdminUsersPage | null> {
  try {
    const { data, error } = await db.rpc('admin_search_users', {
      p_query: query,
      p_limit: limit,
      p_offset: offset,
    })
    if (error) return null
    const rows = z.array(userRowSchema).safeParse(data)
    if (!rows.success) return null
    return {
      total: rows.data[0]?.total ?? 0,
      users: rows.data.map((r) => ({
        id: r.user_id,
        email: r.email,
        displayName: r.display_name,
        role: r.role,
        providers: r.providers,
        createdAt: r.created_at,
        lastSignInAt: r.last_sign_in_at,
        lessonsDone: r.lessons_done,
        boxcoins: r.boxcoins,
      })),
    }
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
