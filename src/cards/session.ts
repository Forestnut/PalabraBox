// The study queue of one flashcard session as pure functions (the screen only renders it).
// A card the learner did not know goes to the back of the queue; one they knew leaves it.

import type { Grade } from './srs'

/** The queue after `result` was given to its first card. */
export function afterGrade(queue: readonly string[], result: Grade): string[] {
  const [first, ...rest] = queue
  if (first === undefined) return []
  return result === 'again' ? [...rest, first] : rest
}

export interface SessionTally {
  /** Cards sent back to the end of the queue (counted every time). */
  again: number
  /** Cards the learner knew (graded good or easy). */
  know: number
}

export function tally(t: SessionTally, result: Grade): SessionTally {
  return result === 'again' ? { ...t, again: t.again + 1 } : { ...t, know: t.know + 1 }
}

/** How a card's next review reads to the learner. `days` as returned by `nextIntervalDays`. */
export type ReturnsIn = { kind: 'today' } | { kind: 'tomorrow' } | { kind: 'days'; n: number }

export function returnsIn(days: number): ReturnsIn {
  if (days <= 0) return { kind: 'today' }
  if (days === 1) return { kind: 'tomorrow' }
  return { kind: 'days', n: days }
}
