// "Practice your mistakes": a short mixed session made of exercises missed on the first try.
import type { MissedExercise } from '../store/mistakesStore'
import type { Lesson } from './types'

/** Exercises per practice session. */
export const PRACTICE_SIZE = 10

/**
 * Which stored mistakes to practise: this course only, newest first, but spread over a few lessons
 * so a session is not one lesson's worth of the same words.
 */
export function pickMistakeIds(
  missed: Record<string, MissedExercise>,
  course: string,
  size = PRACTICE_SIZE,
): string[] {
  const entries = Object.entries(missed)
    .filter(([, m]) => m.course === course)
    .sort((a, b) => b[1].at.localeCompare(a[1].at))
  // Round-robin over lessons, newest lesson first.
  const byLesson = new Map<string, string[]>()
  for (const [id, m] of entries) byLesson.set(m.lessonId, [...(byLesson.get(m.lessonId) ?? []), id])
  const queues = [...byLesson.values()]
  const picked: string[] = []
  while (picked.length < size && queues.some((q) => q.length > 0)) {
    for (const q of queues) {
      const id = q.shift()
      if (id !== undefined && picked.length < size) picked.push(id)
    }
  }
  return picked
}

/** One synthetic lesson holding the wanted exercises (in the given order), without explanations. */
export function buildPracticeLesson(
  lessons: readonly Lesson[],
  ids: readonly string[],
  title: string,
): Lesson | null {
  const byId = new Map(lessons.flatMap((l) => l.exercises.map((e) => [e.id, e] as const)))
  const exercises = ids.flatMap((id) => {
    const e = byId.get(id)
    return e ? [e] : []
  })
  if (exercises.length === 0 || lessons.length === 0) return null
  const first = lessons[0]
  return {
    id: `practice-${first.course.slug}`,
    slug: 'practice',
    kind: 'practice',
    unit_id: first.unit_id,
    title,
    course: first.course,
    explanations: [],
    exercises,
  }
}
