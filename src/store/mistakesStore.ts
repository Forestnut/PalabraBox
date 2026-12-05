/**
 * Exercises the learner got wrong on the first try, so "practice your mistakes" can bring them back.
 * Accounts sync it through `sync_mistakes` (see `mistakesSync.ts`); guests keep it only here. Cleared on sign-out.
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface MissedExercise {
  lessonId: string
  /** Course slug, so each course practises its own mistakes. */
  course: string
  at: string
}

/** The store keeps the most recent mistakes only; a practice session plays a handful of them. */
export const MAX_STORED_MISTAKES = 200

interface MistakesState {
  missed: Record<string, MissedExercise>
  /** Mistakes fixed on this device (exercise id -> when) that the account has not heard about yet. */
  pendingClear: Record<string, string>
  /** A finished lesson: its first-try misses are added, what it got right the first time is cleared. */
  recordLesson: (
    course: string,
    lessonId: string,
    missedIds: readonly string[],
    passedIds: readonly string[],
    at?: string,
  ) => void
  /** Drop exercises that no longer exist (content was replaced) or were just practised. */
  clear: (ids: readonly string[], at?: string) => void
  /**
   * Take the merged list back from the account. `sentMissed` and `sentCleared` are what the call
   * carried: a mistake it carried that is not coming back was fixed on another device (or its exercise
   * is gone), and the fixes it carried are now known to the account.
   */
  applySync: (
    remote: Record<string, MissedExercise>,
    sentMissed: Record<string, MissedExercise>,
    sentCleared: Record<string, string>,
  ) => void
  resetLocal: () => void
}

export function missedCount(missed: Record<string, MissedExercise>, course: string): number {
  return Object.values(missed).filter((m) => m.course === course).length
}

function newest(missed: Record<string, MissedExercise>): Record<string, MissedExercise> {
  const entries = Object.entries(missed)
  if (entries.length <= MAX_STORED_MISTAKES) return missed
  entries.sort((a, b) => b[1].at.localeCompare(a[1].at))
  return Object.fromEntries(entries.slice(0, MAX_STORED_MISTAKES))
}

export const useMistakesStore = create<MistakesState>()(
  persist(
    (set) => ({
      missed: {},
      pendingClear: {},
      recordLesson: (course, lessonId, missedIds, passedIds, at = new Date().toISOString()) =>
        set((s) => {
          const missed = { ...s.missed }
          const pendingClear = { ...s.pendingClear }
          for (const id of passedIds) {
            if (missed[id]) pendingClear[id] = at
            delete missed[id]
          }
          for (const id of missedIds) {
            missed[id] = { lessonId, course, at }
            delete pendingClear[id]
          }
          return { missed: newest(missed), pendingClear }
        }),
      clear: (ids, at = new Date().toISOString()) =>
        set((s) => {
          const missed = { ...s.missed }
          const pendingClear = { ...s.pendingClear }
          for (const id of ids) {
            if (missed[id]) pendingClear[id] = at
            delete missed[id]
          }
          return { missed, pendingClear }
        }),
      applySync: (remote, sentMissed, sentCleared) =>
        set((s) => {
          const pendingClear = { ...s.pendingClear }
          // only the fixes still as sent: a newer fix of the same exercise made meanwhile stays queued
          for (const [id, at] of Object.entries(sentCleared))
            if (pendingClear[id] === at) delete pendingClear[id]
          const missed = { ...s.missed }
          for (const [id, sent] of Object.entries(sentMissed)) {
            // untouched since the call and not returned: fixed elsewhere
            if (!remote[id] && missed[id]?.at === sent.at) delete missed[id]
          }
          for (const [id, theirs] of Object.entries(remote)) {
            // A fix made while the call was in flight is not undone by the server's older copy
            if (pendingClear[id] && pendingClear[id] >= theirs.at) continue
            const mine = missed[id]
            if (!mine || theirs.at > mine.at) missed[id] = theirs
          }
          return { missed: newest(missed), pendingClear }
        }),
      resetLocal: () => set({ missed: {}, pendingClear: {} }),
    }),
    {
      name: 'palabrabox-mistakes',
      version: 2,
      // v1 had no pending fixes
      migrate: (persisted) => ({ pendingClear: {}, ...(persisted as object) }) as MistakesState,
    },
  ),
)
