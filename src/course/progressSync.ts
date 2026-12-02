// Lesson progress between this device and the database.
//
// The database (complete_lesson / lesson_progress) is the source of truth for signed-in users and
// signed-in users; guests have no account and the local store stays as the instant, offline-capable cache. Writes are
// best effort here — a proper retry queue is the "offline sync" part of stage 2.

import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { LessonProgress } from '../store/courseProgressStore'

export type Stamp = 'bronze' | 'silver' | 'gold'

/** Same thresholds as `complete_lesson` in the database. */
export function stampFor(accuracy: number): Stamp {
  if (accuracy >= 0.95) return 'gold'
  if (accuracy >= 0.8) return 'silver'
  return 'bronze'
}

/** The payload for `complete_lesson`; a lesson with nothing playable counts as one correct answer. */
export function resultsFor(summary: { total: number; firstTryCorrect: number }) {
  if (summary.total === 0) return { correct: 1, total: 1 }
  return { correct: summary.firstTryCorrect, total: summary.total }
}

const progressRowSchema = z.object({
  lesson_id: z.string(),
  best_accuracy: z.coerce.number(),
  completions: z.number(),
  last_completed_at: z.string(),
})
export type ProgressRow = z.infer<typeof progressRowSchema>

const maxIso = (a: string, b: string) => (Date.parse(a) >= Date.parse(b) ? a : b)

export function mergeProgress(
  local: Record<string, LessonProgress>,
  rows: ProgressRow[],
): { merged: Record<string, LessonProgress>; toPush: string[] } {
  const merged: Record<string, LessonProgress> = { ...local }
  const onServer = new Set<string>()
  for (const row of rows) {
    onServer.add(row.lesson_id)
    const mine = local[row.lesson_id]
    merged[row.lesson_id] = {
      bestAccuracy: Math.max(mine?.bestAccuracy ?? 0, row.best_accuracy),
      completions: Math.max(mine?.completions ?? 0, row.completions),
      lastCompletedAt: mine
        ? maxIso(mine.lastCompletedAt, row.last_completed_at)
        : row.last_completed_at,
    }
  }
  return { merged, toPush: Object.keys(local).filter((id) => !onServer.has(id)) }
}

export async function reportLesson(
  db: SupabaseClient,
  lessonId: string,
  summary: { total: number; firstTryCorrect: number },
): Promise<boolean> {
  try {
    const { error } = await db.rpc('complete_lesson', {
      p_lesson_id: lessonId,
      p_results: resultsFor(summary),
    })
    return !error
  } catch {
    return false
  }
}

/** Pulls the server's progress, pushes lessons it does not know, and returns the merged result. */
export async function syncProgress(
  db: SupabaseClient,
  local: Record<string, LessonProgress>,
): Promise<Record<string, LessonProgress> | null> {
  try {
    const { data, error } = await db
      .from('lesson_progress')
      .select('lesson_id, best_accuracy, completions, last_completed_at')
    if (error) return null
    const rows = z.array(progressRowSchema).parse(data)
    const { merged, toPush } = mergeProgress(local, rows)
    for (const id of toPush) {
      const acc = local[id].bestAccuracy
      // The server caps a run at the lesson's exercise count, so a short lesson gets a coarser retry.
      const ok = await reportLesson(db, id, { total: 10, firstTryCorrect: Math.round(acc * 10) })
      if (!ok) await reportLesson(db, id, { total: 1, firstTryCorrect: acc >= 0.8 ? 1 : 0 })
    }
    return merged
  } catch {
    return null
  }
}
