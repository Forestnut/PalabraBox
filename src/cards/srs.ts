// Flashcard scheduler: FSRS-5 with its published default weights (open-spaced-repetition), pure and
// deterministic, no dependencies. Each card keeps a stability (days until recall falls to 90%) and a
// difficulty (1-10). `box` stays as a coarse bucket of the interval, because the progress summary and
// the account table (`srs_cards`) were built on it and older app versions still read it.

export type Grade = 'again' | 'good' | 'easy'

export interface CardState {
  /** 0 = learning (due again this session) … MAX_BOX = longest interval. Derived from the interval. */
  box: number
  /** ISO time the card is next due. */
  dueAt: string
  reps: number
  lapses: number
  /** FSRS stability in days; absent on cards studied before FSRS (derived from `box` then). */
  stability?: number
  /** FSRS difficulty 1-10; absent on cards studied before FSRS. */
  difficulty?: number
  /** ISO time of the last change; the newer copy wins when a device and the account disagree. */
  updatedAt?: string
}

/** Interval (days) at which each box starts: the bucket a card falls into is the last one reached. */
export const BOX_FROM_DAYS = [0, 1, 3, 7, 16, 35] as const
export const MAX_BOX = BOX_FROM_DAYS.length - 1
/** From this box on the next review is a week or more away: the card counts as mastered. */
export const MASTERED_BOX = 3
const DAY_MS = 86_400_000
const MAX_INTERVAL_DAYS = 365
const DESIRED_RETENTION = 0.9

// FSRS-5 default parameters.
const W = [
  0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925,
  1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621,
]
const FACTOR = 19 / 81
const DECAY = -0.5
const FSRS_GRADE: Record<Grade, 1 | 3 | 4> = { again: 1, good: 3, easy: 4 }
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))

function initialDifficulty(g: number): number {
  return clamp(W[4] - Math.exp(W[5] * (g - 1)) + 1, 1, 10)
}

function retrievability(elapsedDays: number, stability: number): number {
  return Math.pow(1 + (FACTOR * Math.max(0, elapsedDays)) / stability, DECAY)
}

/** Days until recall falls to the desired retention. */
function intervalFor(stability: number): number {
  const days = (stability / FACTOR) * (Math.pow(DESIRED_RETENTION, 1 / DECAY) - 1)
  return clamp(Math.round(days), 1, MAX_INTERVAL_DAYS)
}

function boxFor(days: number): number {
  let box = 0
  BOX_FROM_DAYS.forEach((from, i) => {
    if (days >= from) box = i
  })
  return box
}

export function newState(now: Date = new Date()): CardState {
  return { box: 0, dueAt: now.toISOString(), reps: 0, lapses: 0, updatedAt: now.toISOString() }
}

/** Stability and difficulty of a card, derived from its box when it was studied before FSRS. */
function memory(state: CardState): { stability: number; difficulty: number } | null {
  if (state.reps === 0 && state.stability === undefined) return null
  return {
    stability: state.stability ?? Math.max(1, BOX_FROM_DAYS[state.box] ?? 1),
    difficulty: state.difficulty ?? 5,
  }
}

/** When the card was last reviewed: its due date minus the interval it was given (or the due date itself). */
function lastReview(state: CardState, stability: number): number {
  const scheduled = state.box === 0 ? 0 : intervalFor(stability)
  return new Date(state.dueAt).getTime() - scheduled * DAY_MS
}

export function grade(state: CardState, result: Grade, now: Date = new Date()): CardState {
  const g = FSRS_GRADE[result]
  const mem = memory(state)
  let stability: number
  let difficulty: number
  if (!mem) {
    stability = W[g - 1]
    difficulty = initialDifficulty(g)
  } else {
    const elapsed = (now.getTime() - lastReview(state, mem.stability)) / DAY_MS
    const r = retrievability(elapsed, mem.stability)
    const d0 = initialDifficulty(4)
    const shifted = mem.difficulty - W[6] * (g - 3)
    const damped = mem.difficulty + ((shifted - mem.difficulty) * (10 - mem.difficulty)) / 9
    difficulty = clamp(W[7] * d0 + (1 - W[7]) * damped, 1, 10)
    if (result === 'again') {
      stability = Math.min(
        mem.stability,
        W[11] *
          Math.pow(mem.difficulty, -W[12]) *
          (Math.pow(mem.stability + 1, W[13]) - 1) *
          Math.exp(W[14] * (1 - r)),
      )
    } else {
      const bonus = result === 'easy' ? W[16] : 1
      stability =
        mem.stability *
        (1 +
          Math.exp(W[8]) *
            (11 - mem.difficulty) *
            Math.pow(mem.stability, -W[9]) *
            (Math.exp(W[10] * (1 - r)) - 1) *
            bonus)
    }
  }
  stability = Math.max(0.1, stability)
  const days = result === 'again' ? 0 : intervalFor(stability)
  return {
    box: boxFor(days),
    dueAt: new Date(now.getTime() + days * DAY_MS).toISOString(),
    reps: state.reps + 1,
    lapses: state.lapses + (result === 'again' ? 1 : 0),
    stability: Math.round(stability * 1000) / 1000,
    difficulty: Math.round(difficulty * 1000) / 1000,
    updatedAt: now.toISOString(),
  }
}

/** Days until the next review if `state` were answered with `result` (0 = again this session). */
export function nextIntervalDays(
  state: CardState | undefined,
  result: Grade,
  now: Date = new Date(),
): number {
  const next = grade(state ?? newState(now), result, now)
  return Math.round((new Date(next.dueAt).getTime() - now.getTime()) / DAY_MS)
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
