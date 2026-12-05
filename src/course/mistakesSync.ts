// Keeps "practice your mistakes" of a signed-in account in step with the server (`sync_mistakes`):
// the device pushes its mistakes and the fixes it made, and gets the merged list back.

import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { MissedExercise } from '../store/mistakesStore'

const rowSchema = z.object({
  id: z.string(),
  lesson_id: z.string(),
  course: z.string(),
  at: z.string(),
})

/** Push `missed` and the fixes in `cleared`; the account's merged list, or null when unreachable. */
export async function syncMistakes(
  db: SupabaseClient,
  missed: Record<string, MissedExercise>,
  cleared: Record<string, string>,
): Promise<Record<string, MissedExercise> | null> {
  try {
    const { data, error } = await db.rpc('sync_mistakes', {
      p_missed: Object.entries(missed).map(([id, m]) => ({ id, course: m.course, at: m.at })),
      p_cleared: Object.entries(cleared).map(([id, at]) => ({ id, at })),
    })
    if (error) return null
    const rows = z.array(rowSchema).safeParse(data)
    if (!rows.success) return null
    const out: Record<string, MissedExercise> = {}
    for (const r of rows.data) out[r.id] = { lessonId: r.lesson_id, course: r.course, at: r.at }
    return out
  } catch {
    return null
  }
}
