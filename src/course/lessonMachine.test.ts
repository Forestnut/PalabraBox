import { describe, expect, it } from 'vitest'
import {
  createLessonState,
  isLessonComplete,
  lessonReducer,
  lessonProgress,
  canGoBack,
  lessonSummary,
  type LessonAction,
  type LessonState,
} from './lessonMachine'

const run = (state: LessonState, ...actions: LessonAction[]) => actions.reduce(lessonReducer, state)
const right: LessonAction = { type: 'answer', correct: true }
const wrong: LessonAction = { type: 'answer', correct: false }
const next: LessonAction = { type: 'continue' }

describe('lesson state machine', () => {
  it('starts with Boxik explanations when there are any', () => {
    const s = createLessonState(['a', 'b'], 2)
    expect(s.phase).toBe('intro')
    const s2 = run(s, { type: 'next_intro' })
    expect(s2).toMatchObject({ phase: 'intro', introIndex: 1 })
    expect(run(s2, { type: 'next_intro' }).phase).toBe('exercise')
  })

  it('can skip the explanations', () => {
    expect(run(createLessonState(['a'], 3), { type: 'skip_intro' }).phase).toBe('exercise')
  })

  it('goes straight to exercises without explanations', () => {
    expect(createLessonState(['a'], 0).phase).toBe('exercise')
  })

  it('shows feedback after an answer and moves on after continue', () => {
    const s = run(createLessonState(['a', 'b'], 0), right)
    expect(s.feedback).toEqual({ correct: true })
    const s2 = run(s, next)
    expect(s2.feedback).toBeNull()
    expect(s2.queue[s2.position]).toBe('b')
  })

  it('ignores a second answer while feedback is shown', () => {
    const s = run(createLessonState(['a', 'b'], 0), right, wrong)
    expect(s.feedback).toEqual({ correct: true })
  })

  it('brings a missed exercise back at the end until it is answered correctly', () => {
    let s = run(createLessonState(['a', 'b'], 0), wrong, next) // a missed
    expect(s.queue).toEqual(['a', 'b', 'a'])
    s = run(s, right, next) // b
    expect(s.queue[s.position]).toBe('a')
    s = run(s, wrong, next) // a missed again
    expect(s.queue).toEqual(['a', 'b', 'a', 'a'])
    s = run(s, right, next)
    expect(s.phase).toBe('summary')
  })

  it('counts progress by exercises solved, not by attempts', () => {
    let s = createLessonState(['a', 'b'], 0)
    expect(lessonProgress(s)).toBe(0)
    s = run(s, wrong, next)
    expect(lessonProgress(s)).toBe(0)
    s = run(s, right, next)
    expect(lessonProgress(s)).toBe(0.5)
    s = run(s, right, next)
    expect(lessonProgress(s)).toBe(1)
  })

  it('takes the progress back together with the position when going back', () => {
    let s = createLessonState(['a', 'b', 'c'], 0)
    s = run(s, right, next, right, next)
    expect(lessonProgress(s)).toBeCloseTo(2 / 3)
    s = run(s, { type: 'back' })
    expect(lessonProgress(s)).toBeCloseTo(1 / 3)
    s = run(s, { type: 'back' })
    expect(lessonProgress(s)).toBe(0)
    // answering again moves it forward once, not twice
    s = run(s, right)
    expect(lessonProgress(s)).toBeCloseTo(1 / 3)
  })

  it('summarises first-try accuracy and the mistakes', () => {
    const s = run(
      createLessonState(['a', 'b', 'c', 'd'], 0),
      wrong,
      next,
      right,
      next,
      right,
      next,
      right,
      next,
      right,
      next,
    )
    expect(s.phase).toBe('summary')
    expect(lessonSummary(s)).toEqual({
      total: 4,
      firstTryCorrect: 3,
      accuracy: 0.75,
      missed: ['a'],
    })
  })

  it('treats an empty lesson as finished', () => {
    expect(createLessonState([], 0).phase).toBe('summary')
  })
})

describe('isLessonComplete', () => {
  it('counts a lesson without playable exercises as complete, so the path does not get stuck', () => {
    expect(isLessonComplete(createLessonState([], 2))).toBe(true)
  })
  it('is false while exercises remain', () => {
    expect(isLessonComplete(createLessonState(['a'], 0))).toBe(false)
  })
})

describe('finish (owner test tool)', () => {
  it('ends the lesson and keeps the first attempts that already happened', () => {
    const s = run(createLessonState(['a', 'b', 'c'], 0), wrong, next, { type: 'finish' })
    expect(s.phase).toBe('summary')
    expect(isLessonComplete(s)).toBe(true)
    expect(s.firstTry).toEqual({ a: false, b: true, c: true })
  })

  it('does nothing once the lesson is over', () => {
    const done = run(createLessonState(['a'], 0), right, next)
    expect(lessonReducer(done, { type: 'finish' })).toBe(done)
  })

  describe('going back', () => {
    it('steps back through explanations and into them from the first exercise', () => {
      const s = run(createLessonState(['a', 'b'], 2), { type: 'next_intro' })
      expect(run(s, { type: 'back' })).toMatchObject({ phase: 'intro', introIndex: 0 })
      const ex = run(s, { type: 'next_intro' })
      expect(ex.phase).toBe('exercise')
      expect(canGoBack(ex)).toBe(true)
      expect(run(ex, { type: 'back' })).toMatchObject({ phase: 'intro', introIndex: 1 })
      expect(canGoBack(run(createLessonState(['a'], 2), { type: 'back' }))).toBe(false)
    })

    it('returns to the previous exercise without changing the first-try result', () => {
      const s = run(createLessonState(['a', 'b'], 0), right, next)
      const back = run(s, { type: 'back' })
      expect(back).toMatchObject({ position: 0, feedback: null, phase: 'exercise' })
      const again = run(back, wrong)
      expect(again.firstTry.a).toBe(true)
      expect(again.queue).toEqual(['a', 'b'])
    })

    it('consumes the queued retry when a missed exercise is answered correctly after going back', () => {
      let s = run(createLessonState(['a', 'b'], 0), wrong, next) // a missed, queue a b a
      expect(s.queue).toEqual(['a', 'b', 'a'])
      s = run(s, { type: 'back' }, right, next, right, next) // fix a, then b
      expect(s.phase).toBe('summary')
    })

    it('cannot go back from the first exercise without explanations, or from the summary', () => {
      const s = createLessonState(['a'], 0)
      expect(canGoBack(s)).toBe(false)
      expect(run(s, { type: 'back' })).toBe(s)
      expect(canGoBack(run(s, right, next))).toBe(false)
    })
  })
})

describe('answer streak', () => {
  it('counts answers right in a row and resets on a miss', () => {
    let s = createLessonState(['a', 'b', 'c', 'd'], 0)
    s = run(s, right)
    expect(s.streak).toBe(1)
    s = run(s, next, right)
    expect(s.streak).toBe(2)
    s = run(s, next, wrong)
    expect(s.streak).toBe(0)
    s = run(s, next, right)
    expect(s.streak).toBe(1)
  })
})

describe('hearts', () => {
  const wrong = (s: LessonState) =>
    lessonReducer(lessonReducer(s, { type: 'answer', correct: false }), { type: 'continue' })

  it('starts with three and loses one per wrong answer', () => {
    let s = createLessonState(['a', 'b', 'c', 'd'], 0)
    expect(s.hearts).toBe(3)
    s = wrong(s)
    expect(s.hearts).toBe(2)
    s = lessonReducer(lessonReducer(s, { type: 'answer', correct: true }), { type: 'continue' })
    expect(s.hearts).toBe(2)
  })

  it('a practice session never costs a heart, so it never stops', () => {
    let s = createLessonState(['a', 'b', 'c', 'd'], 0, { practice: true })
    for (let i = 0; i < 4; i++) {
      s = lessonReducer(lessonReducer(s, { type: 'answer', correct: false }), { type: 'continue' })
    }
    expect(s.hearts).toBe(3)
    expect(s.phase).toBe('exercise')
  })

  it('stops the lesson after the last heart, once the miss was shown', () => {
    let s = createLessonState(['a', 'b', 'c', 'd'], 0)
    s = wrong(wrong(s))
    s = lessonReducer(s, { type: 'answer', correct: false })
    expect(s.hearts).toBe(0)
    expect(s.phase).toBe('exercise') // the correction is still on screen
    s = lessonReducer(s, { type: 'continue' })
    expect(s.phase).toBe('broke')
  })

  it('carries on with the next question after hearts are bought', () => {
    let s = createLessonState(['a', 'b', 'c', 'd'], 0)
    s = wrong(wrong(s))
    s = lessonReducer(lessonReducer(s, { type: 'answer', correct: false }), { type: 'continue' })
    s = lessonReducer(s, { type: 'revive', hearts: 3 })
    expect(s.phase).toBe('exercise')
    expect(s.hearts).toBe(3)
    expect(s.position).toBe(3)
  })

  it('ignores revive outside the broke phase and never goes above the maximum', () => {
    const s = createLessonState(['a'], 0)
    expect(lessonReducer(s, { type: 'revive', hearts: 3 })).toBe(s)
  })

  it('does not charge a heart for answering a solved exercise again after going back', () => {
    let s = createLessonState(['a', 'b'], 0)
    s = lessonReducer(lessonReducer(s, { type: 'answer', correct: true }), { type: 'continue' })
    s = lessonReducer(s, { type: 'back' })
    s = lessonReducer(s, { type: 'answer', correct: false })
    expect(s.hearts).toBe(3)
  })
})
