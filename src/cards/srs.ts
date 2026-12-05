// A small Leitner-box scheduler for flashcards: pure, deterministic, no dependencies. The real
// spaced-repetition engine (FSRS on a server table) is stage 3.4; this keeps the same shape
// (state per card, grade in, next due date out) so it can be swapped without touching the screen.

export type Grade = 'again' | 'good' | 'easy'

export interface CardState {
  /** 0 = learning (due again this session) … MAX_BOX = longest interval. */
  box: number
  /** ISO time the card is next due. */
  dueAt: string
  reps: number
  lapses: number
  /** ISO time of the last change; the newer copy wins when a device and the account disagree. */
  updatedAt?: string
}

/** Days until the next review per box. */
export const INTERVAL_DAYS = [0, 1, 3, 7, 16, 35] as const
export const MAX_BOX = INTERVAL_DAYS.length - 1
/** From this box on the next review is a week or more away: the card counts as mastered. */
export const MASTERED_BOX = 3
const DAY_MS = 86_400_000

export function newState(now: Date = new Date()): CardState {
  return { box: 0, dueAt: now.toISOString(), reps: 0, lapses: 0, updatedAt: now.toISOString() }
}

export function grade(state: CardState, result: Grade, now: Date = new Date()): CardState {
  // Good: one box up. Easy: "I already know this" — two boxes up, and a new card lands straight on mastered.
  const box =
    result === 'again'
      ? 0
      : Math.min(MAX_BOX, result === 'easy' ? Math.max(state.box + 2, MASTERED_BOX) : state.box + 1)
  return {
    box,
    dueAt: new Date(now.getTime() + INTERVAL_DAYS[box] * DAY_MS).toISOString(),
    reps: state.reps + 1,
    lapses: state.lapses + (result === 'again' ? 1 : 0),
    updatedAt: now.toISOString(),
  }
}

/** Days until the next review if `state` were answered with `result` (0 = again this session). */
export function nextIntervalDays(
  state: CardState | undefined,
  result: Grade,
  now: Date = new Date(),
): number {
  return INTERVAL_DAYS[grade(state ?? newState(now), result, now).box]
}

/** A card nobody has studied yet counts as due. */
export function isDue(state: CardState | undefined, now: Date = new Date()): boolean {
  return !state || new Date(state.dueAt).getTime() <= now.getTime()
}

/**
 * The study queue: studied cards that are due (most overdue first), then unseen cards in deck
 * order, at most `maxNew` of them so a long deck does not flood one session.
 */
export function dueIds(
  deck: readonly string[],
  states: Record<string, CardState | undefined>,
  now: Date = new Date(),
  maxNew = 10,
): string[] {
  const review = deck
    .filter((id) => states[id] && isDue(states[id], now))
    .sort((a, b) => new Date(states[a]!.dueAt).getTime() - new Date(states[b]!.dueAt).getTime())
  const fresh = deck.filter((id) => !states[id]).slice(0, maxNew)
  return [...review, ...fresh]
}

export function summarize(
  deck: readonly string[],
  states: Record<string, CardState | undefined>,
): { new: number; learning: number; mastered: number } {
  const out = { new: 0, learning: 0, mastered: 0 }
  for (const id of deck) {
    const s = states[id]
    if (!s) out.new++
    else if (s.box >= MASTERED_BOX) out.mastered++
    else out.learning++
  }
  return out
}
