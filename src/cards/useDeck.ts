import { useEffect, useState } from 'react'
import { DEFAULT_COURSE_SLUG, fetchCourseTree, fetchLesson } from '../course/api'
import { useSettingsStore } from '../store/settingsStore'
import { useCourseProgressStore } from '../store/courseProgressStore'
import { buildDeck, buildSets, type Card, type DeckSet } from './deck'

export type DeckState =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; cards: Card[]; sets: DeckSet[] }

/** The cards for every lesson the learner has finished, in course order. */
export function useDeck(): DeckState & { retry: () => void } {
  const done = useCourseProgressStore((s) => s.lessons)
  const uiLang = useSettingsStore((s) => s.uiLang)
  const [state, setState] = useState<DeckState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  // A stable key so finishing nothing new does not refetch.
  const doneKey = Object.keys(done).sort().join(',')

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const tree = await fetchCourseTree(DEFAULT_COURSE_SLUG, uiLang)
        const ids = tree.units
          .flatMap((u) => u.lessons)
          .map((l) => l.id)
          .filter((id) => doneKey.split(',').includes(id))
        const lessons = await Promise.all(ids.map((id) => fetchLesson(id, uiLang)))
        if (alive) {
          const cards = buildDeck(lessons)
          setState({ status: 'ready', cards, sets: buildSets(tree.units, cards) })
        }
      } catch {
        if (alive) setState({ status: 'error' })
      }
    })()
    return () => {
      alive = false
    }
  }, [doneKey, attempt, uiLang])

  return {
    ...state,
    retry: () => {
      setState({ status: 'loading' })
      setAttempt((n) => n + 1)
    },
  }
}
