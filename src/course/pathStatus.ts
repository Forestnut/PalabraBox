// Which lessons of the course path are open. Linear path: the first unfinished lesson is "current",
// everything after it is locked, finished lessons stay replayable.

export type LessonStatus = 'done' | 'current' | 'locked'

export function lessonStatuses(
  units: readonly { lessons: readonly { id: string }[] }[],
  done: Readonly<Record<string, boolean>>,
): Record<string, LessonStatus> {
  const result: Record<string, LessonStatus> = {}
  let currentFound = false
  for (const unit of units) {
    for (const lesson of unit.lessons) {
      if (done[lesson.id]) {
        result[lesson.id] = 'done'
      } else if (!currentFound) {
        result[lesson.id] = 'current'
        currentFound = true
      } else {
        result[lesson.id] = 'locked'
      }
    }
  }
  return result
}

type PathUnits = readonly { lessons: readonly { id: string }[] }[]

/** Ids of this lesson and every lesson before it, in path order. */
export function lessonIdsThrough(units: PathUnits, lessonId: string): string[] {
  const ids = units.flatMap((u) => u.lessons.map((l) => l.id))
  const at = ids.indexOf(lessonId)
  return at === -1 ? [] : ids.slice(0, at + 1)
}

/** Ids of this lesson and every lesson after it, in path order. */
export function lessonIdsFrom(units: PathUnits, lessonId: string): string[] {
  const ids = units.flatMap((u) => u.lessons.map((l) => l.id))
  const at = ids.indexOf(lessonId)
  return at === -1 ? [] : ids.slice(at)
}
