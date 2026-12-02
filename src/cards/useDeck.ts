import { useEffect, useState } from 'react'
import { DEFAULT_COURSE_SLUG, DEFAULT_UI_LANG, fetchCourseTree, fetchLesson } from '../course/api'
import { useCourseProgressStore } from '../store/courseProgressStore'
import { buildDeck, type Card } from './deck'

export type DeckState =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; cards: Card[] }

/** The cards for every lesson the learner has finished, in course order. */
export function useDeck(): DeckState & { retry: () => void } {
  const done = useCourseProgressStore((s) => s.lessons)
  const [state, setState] = useState<DeckState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  // A stable key so finishing nothing new does not refetch.
  const doneKey = Object.keys(done).sort().join(',')

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const tree = await fetchCourseTree(DEFAULT_COURSE_SLUG, DEFAULT_UI_LANG)
        const ids = tree.units
          .flatMap((u) => u.lessons)
          .map((l) => l.id)
          .filter((id) => doneKey.split(',').includes(id))
        const lessons = await Promise.all(ids.map((id) => fetchLesson(id, DEFAULT_UI_LANG)))
        if (alive) setState({ status: 'ready', cards: buildDeck(lessons) })
      } catch {
        if (alive) setState({ status: 'error' })
      }
    })()
    return () => {
      alive = false
    }
  }, [doneKey, attempt])

  return {
    ...state,
    retry: () => {
      setState({ status: 'loading' })
      setAttempt((n) => n + 1)
    },
  }
}
