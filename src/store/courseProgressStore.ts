/**
 * Progress in schema v2 courses, per lesson id. Local only for now: stage 2 (accounts + guest mode)
 * moves it to the database under the (anonymous) user, with this store as the offline cache.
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
  recordLesson: (lessonId: string, accuracy: number, at?: string) => void
}

export const useCourseProgressStore = create<CourseProgressState>()(
  persist(
    (set) => ({
      lessons: {},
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
    }),
    { name: 'palabrabox-course-progress', version: 1 },
  ),
)

export function selectDoneLessons(
  state: Pick<CourseProgressState, 'lessons'>,
): Record<string, boolean> {
  return Object.fromEntries(Object.keys(state.lessons).map((id) => [id, true]))
}
