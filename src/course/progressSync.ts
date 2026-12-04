// Lesson progress between this device and the database.
//
// The database (complete_lesson / lesson_progress) is the source of truth for signed-in users; guests
// have no account and the local store stays as the instant, offline-capable cache. Writes are best
// effort here; failed lesson reports are retried from reportQueue.ts.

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

/** First attempt of one exercise: the chosen lexeme id (choices) or the typed / assembled text. */
export interface LessonAnswer {
  exercise_id: string
  answer: string
}

const resultSchema = z.object({
  stamp: z.enum(['bronze', 'silver', 'gold']),
  accuracy: z.coerce.number(),
  correct: z.number(),
  total: z.number(),
  coins_awarded: z.number(),
  first_completion: z.boolean(),
})
/** What `complete_lesson` returns: the server's own verdict on the run. */
export type LessonResult = z.infer<typeof resultSchema>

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

export interface SubmitOutcome {
  result: LessonResult | null
  /** The call failed for a reason a later attempt can fix (no connection, server error). */
  retry: boolean
}

/**
 * Sends the first attempt of every exercise to `complete_lesson`, which grades them on the server.
 * A refusal by the server (bad input, not signed in) is final; a missing connection or a 5xx is retryable.
 */
/**
 * The RPC (or its newer signature) does not exist yet: the app can be served a little before the
 * migration that adds `p_run_id` reaches the database. That heals itself, so it must not drop the report.
 */
function isMissingFunction(error: { code?: string }): boolean {
  return error.code === 'PGRST202' || error.code === '42883'
}

export async function submitLesson(
  db: SupabaseClient,
  lessonId: string,
  answers: LessonAnswer[],
  runId?: string,
): Promise<SubmitOutcome> {
  try {
    // p_run_id makes a replay safe: the server answers a known run from its stored verdict.
    const { data, error, status } = await db.rpc('complete_lesson', {
      p_lesson_id: lessonId,
      p_answers: answers,
      ...(runId ? { p_run_id: runId } : {}),
    })
    if (error) return { result: null, retry: !status || status >= 500 || isMissingFunction(error) }
    const parsed = resultSchema.safeParse(data)
    return { result: parsed.success ? parsed.data : null, retry: false }
  } catch {
    return { result: null, retry: true }
  }
}

/** The server's verdict on a run, or null when the call failed (progress stays in the local cache). */
export async function reportLesson(
  db: SupabaseClient,
  lessonId: string,
  answers: LessonAnswer[],
): Promise<LessonResult | null> {
  return (await submitLesson(db, lessonId, answers)).result
}

/** Lessons played as a guest cannot be verified: the server records the stamp but pays no coins. */
export function importItems(
  local: Record<string, LessonProgress>,
  lessonIds: string[],
): { lesson_id: string; accuracy: number }[] {
  return lessonIds.map((id) => ({ lesson_id: id, accuracy: local[id].bestAccuracy }))
}

/**
 * Pulls the server's progress, imports lessons it does not know, and returns the merged result.
 * `holdBack` lists lessons whose verified report is still waiting to be sent: importing them as guest
 * progress would make the server skip the first-completion coins when the report finally arrives.
 */
export async function syncProgress(
  db: SupabaseClient,
  local: Record<string, LessonProgress>,
  holdBack: ReadonlySet<string> = new Set(),
): Promise<Record<string, LessonProgress> | null> {
  try {
    const { data, error } = await db
      .from('lesson_progress')
      .select('lesson_id, best_accuracy, completions, last_completed_at')
    if (error) return null
    const rows = z.array(progressRowSchema).parse(data)
    const { merged, toPush: unknown } = mergeProgress(local, rows)
    const toPush = unknown.filter((id) => !holdBack.has(id))
    for (let i = 0; i < toPush.length; i += 300) {
      // 300 = the server's cap per call
      await db.rpc('import_guest_progress', {
        p_items: importItems(local, toPush.slice(i, i + 300)),
      })
    }
    return merged
  } catch {
    return null
  }
}
