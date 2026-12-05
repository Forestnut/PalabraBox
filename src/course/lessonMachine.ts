// Lesson flow as a pure reducer (no React, no timers): Boxik's explanations, then the exercises.
// A missed exercise comes back at the end of the lesson until it is answered correctly, like
// Duolingo. Accuracy counts first attempts only.

export type LessonPhase = 'intro' | 'exercise' | 'summary' | 'broke'

/** Mistakes allowed in one lesson. */
export const MAX_HEARTS = 3

export interface LessonState {
  phase: LessonPhase
  introIndex: number
  introCount: number
  /** Exercise ids in play order; grows when an exercise is missed. */
  queue: string[]
  position: number
  feedback: { correct: boolean } | null
  /** Result of the first attempt per exercise. */
  firstTry: Record<string, boolean>
  solved: string[]
  total: number
  /** Answers right in a row (any attempt); a miss resets it. Boxik cheers on the longer runs. */
  streak: number
  /** Hearts left; each wrong answer costs one and at zero the lesson stops until hearts are bought. */
  hearts: number
  /** Practice session: mistakes cost no hearts and nothing here is recorded as lesson progress. */
  practice: boolean
}

export type LessonAction =
  | { type: 'next_intro' }
  | { type: 'skip_intro' }
  | { type: 'answer'; correct: boolean }
  | { type: 'continue' }
  /** One step back: the previous explanation, or the previous exercise (answered again, stats unchanged). */
  | { type: 'back' }
  /** Owner test tool: counts every exercise as answered correctly and ends the lesson. */
  | { type: 'finish' }
  /** Hearts were bought after running out: carry on with the next question. */
  | { type: 'revive'; hearts: number }

export function createLessonState(
  exerciseIds: string[],
  introCount: number,
  options: { practice?: boolean } = {},
): LessonState {
  return {
    phase: exerciseIds.length === 0 ? 'summary' : introCount > 0 ? 'intro' : 'exercise',
    introIndex: 0,
    introCount,
    queue: [...exerciseIds],
    position: 0,
    feedback: null,
    firstTry: {},
    solved: [],
    total: exerciseIds.length,
    streak: 0,
    hearts: MAX_HEARTS,
    practice: options.practice ?? false,
  }
}

export function lessonReducer(state: LessonState, action: LessonAction): LessonState {
  switch (action.type) {
    case 'next_intro': {
      if (state.phase !== 'intro') return state
      const introIndex = state.introIndex + 1
      return introIndex >= state.introCount
        ? { ...state, phase: 'exercise' }
        : { ...state, introIndex }
    }
    case 'skip_intro':
      return state.phase === 'intro' ? { ...state, phase: 'exercise' } : state
    case 'answer': {
      if (state.phase !== 'exercise' || state.feedback) return state
      const id = state.queue[state.position]
      const firstTry =
        id in state.firstTry ? state.firstTry : { ...state.firstTry, [id]: action.correct }
      if (action.correct) {
        // Answering a missed exercise correctly after going back consumes its queued retry.
        const queue = state.queue.filter((q, i) => i <= state.position || q !== id)
        return {
          ...state,
          queue,
          feedback: { correct: true },
          streak: state.streak + 1,
          firstTry,
          solved: state.solved.includes(id) ? state.solved : [...state.solved, id],
        }
      }
      // A repeat visit (after going back) must not stretch the lesson: only the first miss re-queues.
      const queuedLater =
        state.solved.includes(id) || state.queue.indexOf(id, state.position + 1) !== -1
      // Answering again an exercise that is already solved (after going back) costs no heart.
      const hearts =
        state.practice || state.solved.includes(id) ? state.hearts : Math.max(0, state.hearts - 1)
      return {
        ...state,
        feedback: { correct: false },
        streak: 0,
        hearts,
        firstTry,
        queue: queuedLater ? state.queue : [...state.queue, id],
      }
    }
    case 'finish': {
      if (state.phase === 'summary') return state
      const ids = [...new Set(state.queue)]
      return {
        ...state,
        phase: 'summary',
        feedback: null,
        firstTry: Object.fromEntries(ids.map((id) => [id, state.firstTry[id] ?? true])),
        solved: ids,
      }
    }
    case 'back': {
      if (state.phase === 'intro') {
        return state.introIndex > 0 ? { ...state, introIndex: state.introIndex - 1 } : state
      }
      if (state.phase !== 'exercise') return state
      if (state.position > 0) return { ...state, position: state.position - 1, feedback: null }
      return state.introCount > 0
        ? { ...state, phase: 'intro', introIndex: state.introCount - 1, feedback: null }
        : state
    }
    case 'revive': {
      if (state.phase !== 'broke' || action.hearts < 1) return state
      const position = state.position + 1
      return {
        ...state,
        hearts: Math.min(MAX_HEARTS, action.hearts),
        position,
        phase: position >= state.queue.length ? 'summary' : 'exercise',
      }
    }
    case 'continue': {
      if (state.phase !== 'exercise' || !state.feedback) return state
      // Out of hearts: the miss was shown, now the lesson stops until hearts are bought (or it is left).
      if (state.hearts === 0 && !state.feedback.correct) {
        return { ...state, feedback: null, phase: 'broke' }
      }
      const position = state.position + 1
      return {
        ...state,
        feedback: null,
        position,
        phase: position >= state.queue.length ? 'summary' : 'exercise',
      }
    }
  }
}

/**
 * 0..1 — share of exercises the learner has got past. It follows the position: going back one question
 * takes the bar back one step, and a missed exercise only counts once its retry has been answered.
 */
export function lessonProgress(state: LessonState): number {
  if (state.total === 0) return 1
  // Everything before the current question counts, plus the current one once it has been answered right.
  const boundary =
    state.phase === 'summary'
      ? state.queue.length
      : state.position + (state.feedback?.correct ? 1 : 0)
  const passed = state.solved.filter((id) => state.queue.lastIndexOf(id) < boundary).length
  return Math.min(1, passed / state.total)
}

export interface LessonSummary {
  total: number
  firstTryCorrect: number
  accuracy: number
  missed: string[]
}

export function lessonSummary(state: LessonState): LessonSummary {
  const ids = Object.keys(state.firstTry)
  const firstTryCorrect = ids.filter((id) => state.firstTry[id]).length
  return {
    total: state.total,
    firstTryCorrect,
    accuracy: state.total === 0 ? 1 : firstTryCorrect / state.total,
    missed: ids.filter((id) => !state.firstTry[id]),
  }
}

/**
 * The lesson counts as finished: either every exercise was solved, or it had no exercise the app can
 * play yet (unsupported types). Recording the latter keeps the path from locking behind it.
 */
export function isLessonComplete(state: LessonState): boolean {
  return state.phase === 'summary'
}

/** Whether there is anything to go back to from this state. */
export function canGoBack(state: LessonState): boolean {
  if (state.phase === 'intro') return state.introIndex > 0
  if (state.phase === 'exercise') return state.position > 0 || state.introCount > 0
  return false
}
