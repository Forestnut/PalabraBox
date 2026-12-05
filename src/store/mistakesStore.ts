/**
 * Exercises the learner got wrong on the first try, so "practice your mistakes" can bring them back.
 * Local only for now (like the flashcard cache before it synced); cleared on sign-out.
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
  /** A finished lesson: its first-try misses are added, what it got right the first time is cleared. */
  recordLesson: (
    course: string,
    lessonId: string,
    missedIds: readonly string[],
    passedIds: readonly string[],
    at?: string,
  ) => void
  /** Drop exercises that no longer exist (content was replaced) or were just practised. */
  clear: (ids: readonly string[]) => void
  resetLocal: () => void
}

export function missedCount(missed: Record<string, MissedExercise>, course: string): number {
  return Object.values(missed).filter((m) => m.course === course).length
}

export const useMistakesStore = create<MistakesState>()(
  persist(
    (set) => ({
      missed: {},
      recordLesson: (course, lessonId, missedIds, passedIds, at = new Date().toISOString()) =>
        set((s) => {
          const missed = { ...s.missed }
          for (const id of passedIds) delete missed[id]
          for (const id of missedIds) missed[id] = { lessonId, course, at }
          const entries = Object.entries(missed)
          if (entries.length > MAX_STORED_MISTAKES) {
            entries.sort((a, b) => b[1].at.localeCompare(a[1].at))
            return { missed: Object.fromEntries(entries.slice(0, MAX_STORED_MISTAKES)) }
          }
          return { missed }
        }),
      clear: (ids) =>
        set((s) => {
          const missed = { ...s.missed }
          for (const id of ids) delete missed[id]
          return { missed }
        }),
      resetLocal: () => set({ missed: {} }),
    }),
    { name: 'palabrabox-mistakes', version: 1 },
  ),
)
