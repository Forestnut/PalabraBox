import { useEffect, useState } from 'react'
import { fetchCourseTree, fetchLesson } from '../course/api'
import { courseFor } from '../course/courses'
import { useSettingsStore } from '../store/settingsStore'
import { useCourseProgressStore } from '../store/courseProgressStore'
import { buildDeck, buildSets, type Card, type DeckSet } from './deck'

type Ready = { status: 'ready'; cards: Card[]; sets: DeckSet[] }
export type DeckState = { status: 'loading' } | { status: 'error' } | Ready

// The deck is rebuilt from the course tree plus one lesson per finished lesson. Without a cache every
// visit to the hub and to a deck repeated all of those requests, which made the first card slow.
// Lessons are fetched once per UI language and kept for the session; a failed request is forgotten so
// a retry really retries.
type Tree = Awaited<ReturnType<typeof fetchCourseTree>>
type LessonData = Awaited<ReturnType<typeof fetchLesson>>
const trees = new Map<string, Promise<Tree>>()
const lessons = new Map<string, Promise<LessonData>>()
const decks = new Map<string, Ready>()

function remember<T>(cache: Map<string, Promise<T>>, key: string, load: () => Promise<T>) {
  let hit = cache.get(key)
  if (!hit) {
    hit = load()
    cache.set(key, hit)
    hit.catch(() => cache.delete(key))
  }
  return hit
}

/** For tests: forget everything cached. */
export function clearDeckCache(): void {
  trees.clear()
  lessons.clear()
  decks.clear()
}

async function buildReady(slug: string, uiLang: string, doneKey: string): Promise<Ready> {
  const scope = `${slug}|${uiLang}`
  const tree = await remember(trees, scope, () => fetchCourseTree(slug, uiLang))
  const doneIds = new Set(doneKey.split(','))
  const ids = tree.units
    .flatMap((u) => u.lessons)
    .map((l) => l.id)
    .filter((id) => doneIds.has(id))
  const fetched = await Promise.all(
    ids.map((id) => remember(lessons, `${scope}|${id}`, () => fetchLesson(id, uiLang))),
  )
  const cards = buildDeck(fetched)
  const ready: Ready = { status: 'ready', cards, sets: buildSets(tree.units, cards) }
  decks.set(`${scope}|${doneKey}`, ready)
  return ready
}

const doneKeyOf = (done: Record<string, unknown>) => Object.keys(done).sort().join(',')

/** Builds the deck in the background (at start-up) so the flashcards open without a wait. Never throws. */
export function warmDeck(): void {
  const { uiLang, courseSlug } = useSettingsStore.getState()
  const slug = courseFor(courseSlug).slug
  const doneKey = doneKeyOf(useCourseProgressStore.getState().lessons)
  if (!doneKey || decks.has(`${slug}|${uiLang}|${doneKey}`)) return
  void buildReady(slug, uiLang, doneKey).catch(() => trees.delete(`${slug}|${uiLang}`))
}

/** The cards for every lesson the learner has finished, in course order. */
export function useDeck(): DeckState & { retry: () => void } {
  const done = useCourseProgressStore((s) => s.lessons)
  const uiLang = useSettingsStore((s) => s.uiLang)
  const slug = courseFor(useSettingsStore((s) => s.courseSlug)).slug
  // A stable key so finishing nothing new does not refetch.
  const doneKey = doneKeyOf(done)
  const cacheKey = `${slug}|${uiLang}|${doneKey}`
  const [loaded, setLoaded] = useState<{ key: string; state: DeckState } | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (decks.has(cacheKey)) return
    let alive = true
    buildReady(slug, uiLang, doneKey).then(
      (ready) => {
        if (alive) setLoaded({ key: cacheKey, state: ready })
      },
      () => {
        trees.delete(`${slug}|${uiLang}`)
        if (alive) setLoaded({ key: cacheKey, state: { status: 'error' } })
      },
    )
    return () => {
      alive = false
    }
  }, [cacheKey, doneKey, attempt, uiLang, slug])

  const state: DeckState =
    decks.get(cacheKey) ?? (loaded?.key === cacheKey ? loaded.state : { status: 'loading' })

  return {
    ...state,
    retry: () => {
      setLoaded(null)
      setAttempt((n) => n + 1)
    },
  }
}
