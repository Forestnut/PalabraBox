// Profile reads/writes for signed-in users. Column grants and RLS in the database are the real
// guard (only display_name, ui_lang, timezone, daily_goal are updatable); this module just
// validates input and keeps the screen free of query details.

import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { ActionResult } from '../auth/authActions'

export const MAX_NAME_LENGTH = 40
export const MIN_DAILY_GOAL = 1
export const MAX_DAILY_GOAL = 10

export interface Profile {
  displayName: string | null
  uiLang: string
  dailyGoal: number
}

const profileRowSchema = z.object({
  display_name: z.string().nullable(),
  ui_lang: z.string(),
  daily_goal: z.number().int(),
})

export function cleanDisplayName(raw: string): string | null {
  const name = raw.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH).trim()
  return name === '' ? null : name
}

export async function fetchProfile(db: SupabaseClient): Promise<Profile | null> {
  try {
    const { data, error } = await db
      .from('profiles')
      .select('display_name, ui_lang, daily_goal')
      .maybeSingle()
    if (error) return null
    const row = profileRowSchema.safeParse(data)
    if (!row.success) return null
    return {
      displayName: row.data.display_name,
      uiLang: row.data.ui_lang,
      dailyGoal: row.data.daily_goal,
    }
  } catch {
    return null
  }
}

export async function updateProfile(
  db: SupabaseClient,
  userId: string,
  patch: { displayName?: string; dailyGoal?: number },
): Promise<ActionResult> {
  const update: Record<string, string | number | null> = {}
  if (patch.displayName !== undefined) update.display_name = cleanDisplayName(patch.displayName)
  if (patch.dailyGoal !== undefined) {
    const g = patch.dailyGoal
    if (!Number.isInteger(g) || g < MIN_DAILY_GOAL || g > MAX_DAILY_GOAL) {
      return { ok: false, message: 'invalid_goal' }
    }
    update.daily_goal = g
  }
  try {
    const { error } = await db.from('profiles').update(update).eq('id', userId)
    return error ? { ok: false, message: error.message } : { ok: true }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) }
  }
}

const EXPORT_TABLES = [
  'profiles',
  'enrollments',
  'lesson_progress',
  'daily_activity',
  'wallet_ledger',
] as const

const EXPORT_PAGE = 1000
/** A stable key per table so pages never overlap or skip rows. */
const EXPORT_ORDER: Record<(typeof EXPORT_TABLES)[number], string> = {
  profiles: 'id',
  enrollments: 'course_id',
  lesson_progress: 'lesson_id',
  daily_activity: 'local_date',
  wallet_ledger: 'id',
}

/** Everything the app stores about the signed-in user (RLS limits each table to their own rows). */
export async function exportMyData(
  db: SupabaseClient,
): Promise<{ exportedAt: string; tables: Record<string, unknown[]> } | null> {
  try {
    const tables: Record<string, unknown[]> = {}
    for (const name of EXPORT_TABLES) {
      const rows: unknown[] = []
      // The API caps one response (max_rows = 1000), so read page by page until a short page.
      for (let from = 0; ; from += EXPORT_PAGE) {
        const { data, error } = await db
          .from(name)
          .select('*')
          .order(EXPORT_ORDER[name], { ascending: true })
          .range(from, from + EXPORT_PAGE - 1)
        if (error) return null
        const page = (data as unknown[] | null) ?? []
        rows.push(...page)
        if (page.length < EXPORT_PAGE) break
      }
      tables[name] = rows
    }
    return { exportedAt: new Date().toISOString(), tables }
  } catch {
    return null
  }
}

/** Erases the account and, by cascade, all its data. The caller must sign out afterwards. */
export async function deleteMyAccount(db: SupabaseClient): Promise<ActionResult> {
  try {
    const { error } = await db.rpc('delete_my_account')
    return error ? { ok: false, message: error.message } : { ok: true }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) }
  }
}
