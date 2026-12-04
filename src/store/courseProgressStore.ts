/**
 * Progress in schema v2 courses, per lesson id. Local only for now: stage 2 (accounts + guest mode)
 * syncs it to the database for signed-in users; for guests this store is the only copy.
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface LessonProgress {
  /** Best first-try accuracy, 0..1. */
  bestAccuracy: number
  completions: number
  lastCompletedAt: string
}

interface CourseProgressState {
  lessons: Record<string, LessonProgress>
  /** Auth user this cache belongs to (null until a session existed). */
  ownerId: string | null
  /** Called when the signed-in user changes: another user's cache is dropped, the first owner adopts it. */
  switchOwner: (userId: string | null) => void
  replaceLessons: (lessons: Record<string, LessonProgress>) => void
  /** Sign-out: forget the account's cache. */
  resetLocal: () => void
  recordLesson: (lessonId: string, accuracy: number, at?: string) => void
  /** Several lessons in one update (the owner's "complete up to here"); lessons already done are kept as they are. */
  recordMany: (lessonIds: string[], accuracy: number, at?: string) => void
}

export const useCourseProgressStore = create<CourseProgressState>()(
  persist(
    (set) => ({
      lessons: {},
      ownerId: null,
      switchOwner: (userId) =>
        set((state) => {
          if (userId === null || userId === state.ownerId) return state
          // First session adopts whatever was played before sign-in; a different user starts clean.
          return state.ownerId === null ? { ownerId: userId } : { ownerId: userId, lessons: {} }
        }),
      replaceLessons: (lessons) => set({ lessons }),
      resetLocal: () => set({ lessons: {}, ownerId: null }),
      recordLesson: (lessonId, accuracy, at = new Date().toISOString()) =>
        set((state) => {
          const prev = state.lessons[lessonId]
          return {
            lessons: {
              ...state.lessons,
              [lessonId]: {
                bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, accuracy),
                completions: (prev?.completions ?? 0) + 1,
                lastCompletedAt: at,
              },
            },
          }
        }),
      recordMany: (lessonIds, accuracy, at = new Date().toISOString()) =>
        set((state) => {
          const lessons = { ...state.lessons }
          for (const id of lessonIds) {
            if (lessons[id]) continue
            lessons[id] = { bestAccuracy: accuracy, completions: 1, lastCompletedAt: at }
          }
          return { lessons }
        }),
    }),
    { name: 'palabrabox-course-progress', version: 1 },
  ),
)

export function selectDoneLessons(
  state: Pick<CourseProgressState, 'lessons'>,
): Record<string, boolean> {
  return Object.fromEntries(Object.keys(state.lessons).map((id) => [id, true]))
}
