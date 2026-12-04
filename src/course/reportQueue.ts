// Retry queue for lesson results that could not reach the server (offline, flaky network, 5xx).
//
// `complete_lesson` is what grades a run and pays Boxcoins, so a result lost to a bad connection would
// silently cost the learner their reward. Failed reports are kept in localStorage and replayed when the
// user is back online. The server stays the judge: replaying the same answers is safe because coins are
// only paid on the first completion, and the run id makes the server count a replayed run once.

import type { SupabaseClient } from '@supabase/supabase-js'
import { submitLesson, type LessonAnswer } from './progressSync'

export interface QueuedReport {
  userId: string
  lessonId: string
  answers: LessonAnswer[]
  /** Identifies this run to the server so a replay is not counted twice (absent on old entries). */
  runId?: string
  queuedAt: number
}

const KEY = 'palabrabox-report-queue'
const MAX_ENTRIES = 50
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000

export function loadQueue(now = Date.now()): QueuedReport[] {
  try {
    const raw = localStorage.getItem(KEY)
    const list: unknown = raw ? JSON.parse(raw) : []
    if (!Array.isArray(list)) return []
    return list.filter(
      (e): e is QueuedReport =>
        !!e &&
        typeof e.userId === 'string' &&
        typeof e.lessonId === 'string' &&
        Array.isArray(e.answers) &&
        typeof e.queuedAt === 'number' &&
        now - e.queuedAt < MAX_AGE_MS,
    )
  } catch {
    return []
  }
}

function saveQueue(list: QueuedReport[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX_ENTRIES)))
  } catch {
    // storage full or blocked: the report is simply not retried
  }
}

/** Adds a report; a newer run of the same lesson by the same user replaces the older one. */
export function enqueueReport(entry: QueuedReport): void {
  const rest = loadQueue().filter(
    (e) => !(e.userId === entry.userId && e.lessonId === entry.lessonId),
  )
  saveQueue([...rest, entry])
}

export function pendingCount(userId: string): number {
  return loadQueue().filter((e) => e.userId === userId).length
}

/** Lessons of this user whose result has not reached the server yet. */
export function pendingLessonIds(userId: string): Set<string> {
  return new Set(
    loadQueue()
      .filter((e) => e.userId === userId)
      .map((e) => e.lessonId),
  )
}

/** Sends a finished lesson; if the server cannot be reached the run is queued for a later retry. */
export async function reportLessonQueued(
  db: SupabaseClient,
  userId: string,
  lessonId: string,
  answers: LessonAnswer[],
) {
  const runId = crypto.randomUUID()
  const outcome = await submitLesson(db, lessonId, answers, runId)
  if (outcome.retry) enqueueReport({ userId, lessonId, answers, runId, queuedAt: Date.now() })
  return outcome.result
}

let flushing = false

/**
 * Replays this user's queued reports in order. Stops at the first one that still cannot be sent;
 * reports the server refused for good (not a connection problem) are dropped instead of looping.
 * Returns how many were delivered.
 */
export async function flushQueue(db: SupabaseClient, userId: string): Promise<number> {
  if (flushing) return 0
  flushing = true
  let delivered = 0
  try {
    for (const entry of loadQueue().filter((e) => e.userId === userId)) {
      const outcome = await submitLesson(db, entry.lessonId, entry.answers, entry.runId)
      if (outcome.retry) break
      saveQueue(loadQueue().filter((e) => !(e.userId === userId && e.lessonId === entry.lessonId)))
      if (outcome.result) delivered++
    }
  } finally {
    flushing = false
  }
  return delivered
}
