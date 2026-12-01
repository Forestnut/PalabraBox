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
