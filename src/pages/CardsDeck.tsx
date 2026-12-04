import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faCheck,
  faMagnifyingGlass,
  faRotateLeft,
  faVolumeHigh,
  faXmark,
  faAnglesUp,
} from '@fortawesome/free-solid-svg-icons'
import { cn } from '../utils/cn'
import { PageTransition } from '../components/layout/PageTransition'
import { ScreenWrapper } from '../components/layout/ScreenWrapper'
import { BackButton } from '../components/layout/BackButton'
import { StudyCard } from '../components/cards/StudyCard'
import { exitDirFor, type ExitDir } from '../cards/swipe'
import { Button } from '../components/ui/Button'
import { Mascot } from '../components/ui/Mascot'
import { useUiLang } from '../course/useUiLang'
import { type StringKey } from '../course/strings'
import {
  dueIds,
  MASTERED_BOX,
  nextIntervalDays,
  summarize,
  type CardState,
  type Grade,
} from '../cards/srs'
import { afterGrade, returnsIn, tally, type SessionTally } from '../cards/session'
import type { Card } from '../cards/deck'
import { useDeck } from '../cards/useDeck'
import { useCardsStore } from '../store/cardsStore'
import { useSettingsStore } from '../store/settingsStore'
import { speak, cancelSpeech } from '../speak'
import type { LangCode } from '../speak'
import { speakableText } from '../course/exercises'

const NEW_PER_SESSION = 20
const NO_HISTORY: UndoStep[] = []
const NO_QUEUE: string[] = []

interface UndoStep {
  id: string
  prev: CardState | undefined
  queue: string[]
  tally: SessionTally
}

interface Session {
  key: string
  /** Distinct per started session, so a restarted session never reuses a flipped card's key. */
  run: number
  queue: string[]
  total: number
  tally: SessionTally
  history: UndoStep[]
}

let sessionRuns = 0
const newSession = (key: string, queue: string[]): Session => ({
  key,
  run: ++sessionRuns,
  queue,
  total: queue.length,
  tally: { again: 0, know: 0 },
  history: [],
})

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <PageTransition>
      <ScreenWrapper className="flex flex-col items-center gap-4 py-5 max-w-2xl">
        {children}
      </ScreenWrapper>
    </PageTransition>
  )
}

/** Percentage ring like Quizlet's end-of-session summary. */
function Ring({ pct }: { pct: number }) {
  const r = 42
  const c = 2 * Math.PI * r
  return (
    <svg viewBox="0 0 100 100" className="w-28 h-28 -rotate-90" role="img" aria-label={`${pct}%`}>
      <circle cx="50" cy="50" r={r} fill="none" strokeWidth="11" className="stroke-pb-sand" />
      <motion.circle
        cx="50"
        cy="50"
        r={r}
        fill="none"
        strokeWidth="11"
        strokeLinecap="round"
        className="stroke-pb-emerald"
        strokeDasharray={c}
        initial={{ strokeDashoffset: c }}
        animate={{ strokeDashoffset: c * (1 - pct / 100) }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
      />
      <text
        x="50"
        y="50"
        transform="rotate(90 50 50)"
        textAnchor="middle"
        dominantBaseline="central"
        className="fill-pb-dark text-[22px] font-black"
      >
        {pct}%
      </text>
    </svg>
  )
}

const GRADES: {
  grade: Grade
  key: string
  label: StringKey
  tone: string
  icon: typeof faCheck
}[] = [
  {
    grade: 'again',
    key: '←',
    label: 'cardsStillLearning',
    tone: 'bg-orange-50 text-orange-800 border-orange-300 hover:bg-orange-100',
    icon: faXmark,
  },
  {
    grade: 'easy',
    key: '↑',
    label: 'cardsTooEasy',
    tone: 'bg-sky-50 text-sky-800 border-sky-300 hover:bg-sky-100',
    icon: faAnglesUp,
  },
  {
    grade: 'good',
    key: '→',
    label: 'cardsKnow',
    tone: 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100',
    icon: faCheck,
  },
]

const STATUS_FILTERS = ['all', 'new', 'learning', 'mastered'] as const
type StatusFilter = (typeof STATUS_FILTERS)[number]

const statusOf = (s: CardState | undefined): Exclude<StatusFilter, 'all'> =>
  !s ? 'new' : s.box >= MASTERED_BOX ? 'mastered' : 'learning'

/**
 * Study one set of cards (`/cards/set/:unitId`) or today's review across every set (`/cards/review`).
 * "Study" is a swipeable stack; "List" shows every card of the scope with its status, like a Quizlet set.
 */
export default function CardsDeck() {
  const { t } = useUiLang()
  const navigate = useNavigate()
  const { unitId } = useParams<{ unitId: string }>()
  const isReview = unitId === undefined
  const deck = useDeck()
  const states = useCardsStore((s) => s.states)
  const review = useCardsStore((s) => s.review)
  const restore = useCardsStore((s) => s.restore)
  const resetCards = useCardsStore((s) => s.resetCards)
  const volume = useSettingsStore((s) => s.volume.tts)
  const rate = useSettingsStore((s) => s.speechSpeed)

  const set = deck.status === 'ready' ? deck.sets.find((s) => s.id === unitId) : undefined
  const allCards = useMemo(() => (deck.status === 'ready' ? deck.cards : []), [deck])
  const scopeIds = useMemo(
    () => (isReview ? allCards.map((c) => c.id) : (set?.cardIds ?? [])),
    [isReview, allCards, set],
  )
  const byId = useMemo(() => new Map(allCards.map((c) => [c.id, c])), [allCards])
  const scopeKey = `${unitId ?? 'review'}:${scopeIds.join(',')}`

  const [view, setView] = useState<'study' | 'list'>('study')
  // Flip state belongs to one card (keyed), so a card that is leaving never flips back mid-exit.
  const [flippedKey, setFlippedKey] = useState<string | null>(null)
  const [exitDir, setExitDir] = useState<ExitDir>('right')

  // The queue is built once per scope (and again when the deck itself changes, e.g. server progress
  // arrives after sign-in); grading only edits it locally, so a session is never reset mid-way.
  const [session, setSession] = useState<Session | null>(null)
  const buildQueue = useCallback(
    () =>
      dueIds(scopeIds, useCardsStore.getState().states, new Date(), isReview ? 0 : NEW_PER_SESSION),
    [scopeIds, isReview],
  )
  if (deck.status === 'ready' && scopeIds.length > 0 && session?.key !== scopeKey) {
    setSession(newSession(scopeKey, buildQueue()))
  }
  const queue = session?.queue ?? NO_QUEUE
  const total = session?.total ?? 0
  const history = session?.history ?? NO_HISTORY
  const tallyNow = session?.tally ?? { again: 0, know: 0 }
  const current: Card | undefined = queue.length > 0 ? byId.get(queue[0]) : undefined
  const cardKey = current
    ? `${session?.run ?? 0}:${current.id}:${tallyNow.again}:${tallyNow.know}`
    : ''
  const flipped = flippedKey === cardKey
  const toggleFlip = useCallback(
    () => setFlippedKey((k) => (k === cardKey ? null : cardKey)),
    [cardKey],
  )

  const speakIt = useCallback(
    (text: string, lang: string) => {
      speak(speakableText(text), { defaultLang: lang as LangCode, volume, rate }).catch(
        () => undefined,
      )
    },
    [volume, rate],
  )
  useEffect(() => cancelSpeech, [])

  const answer = useCallback(
    (result: Grade) => {
      if (!session || queue.length === 0) return
      const id = queue[0]
      const prev = useCardsStore.getState().states[id]
      review(id, result)
      setExitDir(exitDirFor(result))
      try {
        navigator.vibrate?.(result === 'again' ? [8, 40, 8] : 10)
      } catch {
        // vibration is a nicety only
      }
      setSession((cur) =>
        cur
          ? {
              ...cur,
              queue: afterGrade(cur.queue, result),
              tally: tally(cur.tally, result),
              history: [...cur.history, { id, prev, queue: cur.queue, tally: cur.tally }],
            }
          : cur,
      )
    },
    [session, queue, review],
  )

  const undo = useCallback(() => {
    if (history.length === 0) return
    const last = history[history.length - 1]
    restore(last.id, last.prev)
    setExitDir('right')
    setSession((cur) =>
      cur
        ? { ...cur, queue: last.queue, tally: last.tally, history: cur.history.slice(0, -1) }
        : cur,
    )
  }, [history, restore])

  const startWith = (ids: string[]) => {
    setSession(newSession(scopeKey, ids))
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (view !== 'study') return
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      if (target && /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(target.tagName)) return
      if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') {
        e.preventDefault()
        undo()
      } else if (!current) {
        return
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        toggleFlip()
      } else if (e.key === 'ArrowLeft') answer('again')
      else if (e.key === 'ArrowRight') answer('good')
      else if (e.key === 'ArrowUp') answer('easy')
      else if (e.key === 'ArrowDown') {
        e.preventDefault()
        toggleFlip()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view, current, answer, undo, toggleFlip])

  // ---- list view state
  const [filter, setFilter] = useState<StatusFilter>('all')
  const [query, setQuery] = useState('')
  const listCards = useMemo(() => {
    const q = query.trim().toLowerCase()
    return scopeIds
      .map((id) => byId.get(id))
      .filter((c): c is Card => !!c)
      .filter((c) => filter === 'all' || statusOf(states[c.id]) === filter)
      .filter(
        (c) =>
          !q || c.front.text.toLowerCase().includes(q) || c.back.text.toLowerCase().includes(q),
      )
  }, [scopeIds, byId, states, filter, query])

  const back = () => navigate('/cards')

  if (deck.status === 'loading') {
    return (
      <Shell>
        <div className="animate-pulse w-full max-w-md aspect-3/2 rounded-3xl bg-white border-2 border-pb-line" />
      </Shell>
    )
  }
  if (deck.status === 'error') {
    return (
      <Shell>
        <div className="w-full flex">
          <BackButton fallbackUrl="/cards" />
        </div>
        <p role="alert" className="font-bold text-pb-error">
          {t('loadError')}
        </p>
        <Button onClick={deck.retry}>{t('retry')}</Button>
      </Shell>
    )
  }
  if (scopeIds.length === 0) {
    return (
      <Shell>
        <div className="w-full flex">
          <BackButton fallbackUrl="/cards" />
        </div>
        <Mascot mood="sleeping" size="lg" />
        <p className="text-center font-bold text-pb-text-light max-w-sm">{t('cardsEmpty')}</p>
        <Button onClick={() => navigate('/learn')}>{t('cardsGoLearn')}</Button>
      </Shell>
    )
  }

  const stats = summarize(scopeIds, states)
  const finished = !current
  const title = isReview ? t('cardsReviewTitle') : (set?.title ?? '')
  const left = queue.length
  const donePct = total === 0 ? 100 : Math.min(100, ((total - left) / total) * 100)
  const masteredPct = Math.round((stats.mastered / scopeIds.length) * 100)
  const unmastered = scopeIds.filter((id) => (states[id]?.box ?? 0) < MASTERED_BOX)

  const tab = (v: 'study' | 'list', label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={view === v}
      onClick={() => {
        setView(v)
      }}
      className={cn(
        'flex-1 h-10 rounded-xl text-sm font-black cursor-pointer transition',
        view === v
          ? 'bg-white text-pb-dark border-2 border-pb-line shadow-soft'
          : 'text-pb-text-light',
      )}
    >
      {label}
    </button>
  )

  const hint = (g: Grade) => {
    const r = returnsIn(nextIntervalDays(current ? states[current.id] : undefined, g))
    return r.kind === 'today'
      ? t('cardsReturnsToday')
      : r.kind === 'tomorrow'
        ? t('cardsReturnsTomorrow')
        : t('cardsReturnsDays', { n: r.n })
  }

  return (
    <Shell>
      <div className="w-full flex items-center gap-3">
        <BackButton fallbackUrl="/cards" />
        <h1 className="min-w-0 flex-1 truncate text-lg font-black text-pb-dark">{title}</h1>
      </div>
      <div role="tablist" className="w-full flex gap-1 p-1 rounded-2xl bg-pb-sand">
        {tab('study', t('cardsStudy'))}
        {tab('list', t('cardsList'))}
      </div>

      {view === 'study' && !finished && (
        <>
          <div className="w-full flex items-center gap-2.5">
            <motion.span
              key={`a${tallyNow.again}`}
              initial={{ scale: 1.3 }}
              animate={{ scale: 1 }}
              className="min-w-10 text-center rounded-full border-2 border-orange-400 bg-orange-50 px-2.5 py-0.5 text-sm font-black text-orange-700 tabular-nums"
              aria-label={t('cardsStillLearning')}
            >
              {tallyNow.again}
            </motion.span>
            <div className="flex-1 h-3 rounded-full bg-pb-sand overflow-hidden" aria-hidden="true">
              <motion.div
                className="h-full rounded-full bg-pb-emerald"
                animate={{ width: `${donePct}%` }}
                transition={{ type: 'spring', stiffness: 160, damping: 22 }}
              />
            </div>
            <span className="text-sm font-extrabold text-pb-text-light tabular-nums">
              {t('cardsLeft', { n: left })}
            </span>
            <motion.span
              key={`k${tallyNow.know}`}
              initial={{ scale: 1.3 }}
              animate={{ scale: 1 }}
              className="min-w-10 text-center rounded-full border-2 border-emerald-500 bg-emerald-50 px-2.5 py-0.5 text-sm font-black text-emerald-700 tabular-nums"
              aria-label={t('cardsKnow')}
            >
              {tallyNow.know}
            </motion.span>
          </div>

          <div className="w-full flex-1 flex flex-col items-center justify-center min-h-72">
            <AnimatePresence mode="wait" custom={exitDir}>
              {current && (
                <StudyCard
                  key={cardKey}
                  card={current}
                  flipped={flipped}
                  onFlip={() => toggleFlip()}
                  onSpeak={speakIt}
                  onSwipe={answer}
                  exitDir={exitDir}
                  labels={{
                    flip: t('cardsFlip'),
                    listen: t('cardsListen'),
                    know: t('cardsKnow'),
                    learning: t('cardsStillLearning'),
                    easy: t('cardsTooEasy'),
                    example: t('cardsExample'),
                  }}
                />
              )}
            </AnimatePresence>
          </div>

          <div className="w-full max-w-md grid grid-cols-3 gap-2.5">
            {GRADES.map((g) => (
              <button
                key={g.grade}
                type="button"
                onClick={() => answer(g.grade)}
                className={cn(
                  'min-h-16 rounded-2xl border-2 px-1.5 py-2 cursor-pointer transition active:scale-95 flex flex-col items-center justify-center gap-0.5',
                  g.tone,
                )}
              >
                <span className="flex items-center gap-1.5 text-sm font-black leading-tight text-center">
                  <FontAwesomeIcon icon={g.icon} />
                  {t(g.label)}
                </span>
                <span className="text-[11px] font-bold opacity-75 leading-tight text-center">
                  {hint(g.grade)}
                </span>
              </button>
            ))}
          </div>

          <div className="w-full max-w-md flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={undo}
              disabled={history.length === 0}
              title={`${t('cardsUndo')} (Z)`}
              className="h-10 px-3 rounded-full bg-white border-2 border-pb-line text-sm font-extrabold text-pb-dark inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-default"
            >
              <FontAwesomeIcon icon={faRotateLeft} />
              {t('cardsUndo')}
            </button>
            <p className="text-xs font-semibold text-pb-text-light text-right">
              {t('cardsSwipeHint')}
            </p>
          </div>
          <details className="w-full max-w-md rounded-2xl bg-white/70 border-2 border-pb-line px-4 py-2.5 text-sm">
            <summary className="cursor-pointer font-extrabold text-pb-dark">
              {t('cardsHowTitle')}
            </summary>
            <p className="mt-2 font-semibold text-pb-text-light leading-relaxed">
              {t('cardsHowBody')}
            </p>
          </details>
        </>
      )}

      {view === 'study' && finished && (
        <div className="w-full flex flex-col items-center gap-5 py-2 text-center">
          <Mascot mood={stats.mastered === scopeIds.length ? 'celebrate' : 'happy'} size="lg" />
          <h2 className="text-2xl font-black text-pb-dark max-w-sm">
            {total === 0 ? t('cardsDoneTitle') : t('cardsSummaryTitle')}
          </h2>
          <div className="w-full max-w-md rounded-3xl bg-white border-2 border-pb-line shadow-soft p-5 flex items-center gap-5 text-left">
            <Ring pct={masteredPct} />
            <div className="flex-1 flex flex-col gap-2">
              <p className="text-xs font-black uppercase tracking-widest text-pb-text-light">
                {t('cardsYourProgress')}
              </p>
              {(
                [
                  ['cardsMastered', stats.mastered, 'bg-emerald-50 text-emerald-800'],
                  ['cardsLearning', stats.learning, 'bg-orange-50 text-orange-800'],
                  ['cardsRemaining', stats.new, 'bg-pb-sand text-pb-dark'],
                ] as const
              ).map(([key, n, tone]) => (
                <span
                  key={key}
                  className={cn(
                    'flex justify-between rounded-xl px-3 py-1.5 text-sm font-extrabold',
                    tone,
                  )}
                >
                  {t(key)}
                  <span className="tabular-nums">{n}</span>
                </span>
              ))}
            </div>
          </div>
          <div className="w-full max-w-md flex flex-col gap-2.5">
            {unmastered.length > 0 && (
              <Button onClick={() => startWith(unmastered)}>
                {t('cardsStudyN', { n: unmastered.length })}
              </Button>
            )}
            <Button variant="secondary" onClick={() => startWith([...scopeIds])}>
              {t('cardsStudyAll')}
            </Button>
            {!isReview && (
              <Button
                variant="ghost"
                onClick={() => {
                  if (window.confirm(t('cardsResetConfirm'))) {
                    resetCards(scopeIds)
                    startWith([...scopeIds])
                  }
                }}
              >
                {t('cardsReset')}
              </Button>
            )}
            <Button variant="ghost" onClick={back}>
              {t('cardsBackToSets')}
            </Button>
          </div>
        </div>
      )}

      {view === 'list' && (
        <div className="w-full flex flex-col gap-3">
          <label className="relative block">
            <span className="sr-only">{t('cardsSearch')}</span>
            <FontAwesomeIcon
              icon={faMagnifyingGlass}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-pb-text-light"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('cardsSearch')}
              className="w-full h-11 rounded-xl bg-white border-2 border-pb-line pl-10 pr-3 text-base font-semibold text-pb-dark outline-none focus:border-pb-amber"
            />
          </label>
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1" role="group">
            {STATUS_FILTERS.map((f) => {
              const n =
                f === 'all'
                  ? scopeIds.length
                  : f === 'new'
                    ? stats.new
                    : f === 'learning'
                      ? stats.learning
                      : stats.mastered
              const label =
                f === 'all'
                  ? t('cardsFilterAll')
                  : t(
                      f === 'new'
                        ? 'cardsNew'
                        : f === 'learning'
                          ? 'cardsLearning'
                          : 'cardsMastered',
                    )
              return (
                <button
                  key={f}
                  type="button"
                  aria-pressed={filter === f}
                  onClick={() => setFilter(f)}
                  className={cn(
                    'shrink-0 h-9 px-3.5 rounded-full border-2 text-sm font-extrabold cursor-pointer',
                    filter === f
                      ? 'bg-pb-dark text-white border-pb-dark'
                      : 'bg-white text-pb-dark border-pb-line',
                  )}
                >
                  {label} · {n}
                </button>
              )
            })}
          </div>
          {listCards.length === 0 ? (
            <p className="py-6 text-center font-bold text-pb-text-light">{t('cardsNoMatch')}</p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {listCards.map((c) => {
                const st = statusOf(states[c.id])
                return (
                  <li
                    key={c.id}
                    className="rounded-2xl bg-white border-2 border-pb-line p-3.5 flex items-start gap-3"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        'mt-1.5 w-2.5 h-2.5 shrink-0 rounded-full',
                        st === 'mastered'
                          ? 'bg-pb-emerald'
                          : st === 'learning'
                            ? 'bg-pb-amber'
                            : 'bg-pb-line',
                      )}
                      title={t(
                        st === 'new'
                          ? 'cardsNew'
                          : st === 'learning'
                            ? 'cardsLearning'
                            : 'cardsMastered',
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-base font-black text-pb-dark break-words">
                        {c.front.text}
                      </p>
                      <p className="text-base font-bold text-pb-emerald break-words">
                        {c.back.text}
                      </p>
                      {c.example && (
                        <p className="mt-1 text-sm font-semibold text-pb-text-light leading-snug">
                          {c.example.target} — {c.example.source}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      aria-label={t('cardsListen')}
                      onClick={() => speakIt(c.front.text, c.front.lang)}
                      className="w-10 h-10 shrink-0 rounded-full bg-pb-amber/15 text-pb-amber-ink flex items-center justify-center cursor-pointer active:scale-90"
                    >
                      <FontAwesomeIcon icon={faVolumeHigh} />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </Shell>
  )
}
