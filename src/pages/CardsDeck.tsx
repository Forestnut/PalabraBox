import { useCallback, useEffect, useMemo, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faChevronLeft,
  faChevronRight,
  faRotateLeft,
  faShuffle,
} from '@fortawesome/free-solid-svg-icons'
import { cn } from '../utils/cn'
import { useNavigate } from 'react-router-dom'
import { PageTransition } from '../components/layout/PageTransition'
import { ScreenWrapper } from '../components/layout/ScreenWrapper'
import { BackButton } from '../components/layout/BackButton'
import { DeckCard } from '../components/cards/DeckCard'
import { Button } from '../components/ui/Button'
import { Mascot } from '../components/ui/Mascot'
import { useUiLang } from '../course/useUiLang'
import { dueIds, nextIntervalDays, summarize, type CardState, type Grade } from '../cards/srs'
import { useDeck } from '../cards/useDeck'
import { useCardsStore } from '../store/cardsStore'
import { useSettingsStore } from '../store/settingsStore'
import { speak, cancelSpeech } from '../speak'
import type { LangCode } from '../speak'
import { speakableText } from '../course/exercises'

const GRADES: {
  grade: Grade
  key: string
  label: 'cardsAgain' | 'cardsGood' | 'cardsEasy'
  tone: string
}[] = [
  {
    grade: 'again',
    key: '1',
    label: 'cardsAgain',
    tone: 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100',
  },
  {
    grade: 'good',
    key: '2',
    label: 'cardsGood',
    tone: 'bg-orange-50 text-orange-800 border-orange-200 hover:bg-orange-100',
  },
  {
    grade: 'easy',
    key: '3',
    label: 'cardsEasy',
    tone: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100',
  },
]

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <PageTransition>
      <ScreenWrapper className="flex flex-col items-center gap-5 py-6 max-w-2xl">
        {children}
      </ScreenWrapper>
    </PageTransition>
  )
}

const NEW_PER_SESSION = 10
const NO_HISTORY: UndoStep[] = []

interface UndoStep {
  id: string
  prev: CardState | undefined
  queue: string[]
}

interface Session {
  key: string
  queue: string[]
  total: number
  history: UndoStep[]
}

export default function CardsDeck() {
  const { t } = useUiLang()
  const navigate = useNavigate()
  const deck = useDeck()
  const states = useCardsStore((s) => s.states)
  const review = useCardsStore((s) => s.review)
  const restore = useCardsStore((s) => s.restore)
  const volume = useSettingsStore((s) => s.volume.tts)
  const rate = useSettingsStore((s) => s.speechSpeed)

  const cards = useMemo(() => (deck.status === 'ready' ? deck.cards : []), [deck])
  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards])
  const ids = useMemo(() => cards.map((c) => c.id), [cards])

  const [mode, setMode] = useState<'study' | 'browse'>('study')
  const [flipped, setFlipped] = useState(false)
  const idsKey = ids.join(',')

  // The queue is rebuilt whenever the deck itself changes (e.g. server progress arrives after
  // sign-in); grading only edits it locally, so a study session is never reset mid-way.
  const [session, setSession] = useState<Session | null>(null)
  const startSession = useCallback(
    (maxNew: number) => {
      const q = dueIds(ids, useCardsStore.getState().states, new Date(), maxNew)
      setSession({ key: idsKey, queue: q, total: q.length, history: [] })
      setFlipped(false)
    },
    [ids, idsKey],
  )
  if (deck.status === 'ready' && session?.key !== idsKey) {
    const q = dueIds(ids, useCardsStore.getState().states, new Date(), NEW_PER_SESSION)
    setSession({ key: idsKey, queue: q, total: q.length, history: [] })
    setFlipped(false)
  }
  const queue = session?.queue ?? null
  const total = session?.total ?? 0
  const history = session?.history ?? NO_HISTORY

  // Browse mode: every card in order (or shuffled), moved with the arrows like Quizlet.
  const [order, setOrder] = useState<string[] | null>(null)
  const [index, setIndex] = useState(0)
  const browseIds = order && order.length === ids.length ? order : ids
  const browseCard = byId.get(browseIds[Math.min(index, Math.max(browseIds.length - 1, 0))])
  const move = useCallback(
    (delta: number) => {
      setIndex((i) => Math.min(Math.max(i + delta, 0), Math.max(browseIds.length - 1, 0)))
      setFlipped(false)
    },
    [browseIds.length],
  )
  const shuffle = () => {
    const a = [...ids]
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    setOrder(a)
    setIndex(0)
    setFlipped(false)
  }

  useEffect(() => cancelSpeech, [])

  const current = queue && queue.length > 0 ? byId.get(queue[0]) : undefined
  const shown = mode === 'study' ? current : browseCard

  const speakIt = useCallback(
    (text: string, lang: string) => {
      speak(speakableText(text), { defaultLang: lang as LangCode, volume, rate }).catch(
        () => undefined,
      )
    },
    [volume, rate],
  )

  const answer = useCallback(
    (result: Grade) => {
      if (!queue || queue.length === 0) return
      const [id, ...rest] = queue
      const prev = useCardsStore.getState().states[id]
      review(id, result)
      // A missed card comes back at the end of this session; the rest leave the queue.
      setSession((cur) =>
        cur
          ? {
              ...cur,
              queue: result === 'again' ? [...rest, id] : rest,
              history: [...cur.history, { id, prev, queue }],
            }
          : cur,
      )
      setFlipped(false)
    },
    [queue, review],
  )

  const undo = useCallback(() => {
    if (history.length === 0) return
    const last = history[history.length - 1]
    restore(last.id, last.prev)
    setSession((cur) =>
      cur ? { ...cur, queue: last.queue, history: cur.history.slice(0, -1) } : cur,
    )
    setFlipped(false)
  }, [history, restore])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      if (target && /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(target.tagName)) return
      if (mode === 'browse') {
        if (e.key === 'ArrowLeft') move(-1)
        else if (e.key === 'ArrowRight') move(1)
        else if (
          e.key === ' ' ||
          e.key === 'Enter' ||
          e.key === 'ArrowUp' ||
          e.key === 'ArrowDown'
        ) {
          e.preventDefault()
          setFlipped((f) => !f)
        }
        return
      }
      if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') {
        e.preventDefault()
        undo()
        return
      }
      if (!current) return
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        setFlipped((f) => !f)
      } else if (flipped) {
        const hit = GRADES.find((g) => g.key === e.key)
        if (hit) answer(hit.grade)
        else if (e.key === 'ArrowLeft') answer('again')
        else if (e.key === 'ArrowRight') answer('good')
        else if (e.key === 'ArrowUp') answer('easy')
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault()
        setFlipped(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mode, current, flipped, answer, undo, move])

  if (deck.status === 'loading') {
    return (
      <Shell>
        <div className="animate-pulse w-full max-w-md aspect-3/2 rounded-2xl bg-white border-2 border-pb-line" />
      </Shell>
    )
  }

  if (deck.status === 'error') {
    return (
      <Shell>
        <div className="w-full flex">
          <BackButton fallbackUrl="/menu" />
        </div>
        <p role="alert" className="font-bold text-pb-error">
          {t('loadError')}
        </p>
        <Button onClick={deck.retry}>{t('retry')}</Button>
      </Shell>
    )
  }

  if (cards.length === 0) {
    return (
      <Shell>
        <div className="w-full flex">
          <BackButton fallbackUrl="/menu" />
        </div>
        <Mascot mood="sleeping" size="lg" />
        <p className="text-center font-bold text-pb-text-light max-w-sm">{t('cardsEmpty')}</p>
        <Button onClick={() => navigate('/learn')}>{t('cardsGoLearn')}</Button>
      </Shell>
    )
  }

  const stats = summarize(ids, states)
  const left = queue?.length ?? 0
  const done = total - left
  const tab = (m: 'study' | 'browse', label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === m}
      onClick={() => {
        setMode(m)
        setFlipped(false)
      }}
      className={cn(
        'flex-1 h-10 rounded-xl text-sm font-black cursor-pointer transition',
        mode === m
          ? 'bg-white text-pb-dark border-2 border-pb-line shadow-soft'
          : 'text-pb-text-light',
      )}
    >
      {label}
    </button>
  )

  return (
    <Shell>
      <div className="w-full flex items-center gap-4">
        <BackButton fallbackUrl="/menu" />
        <div role="tablist" className="flex-1 flex gap-1 p-1 rounded-2xl bg-pb-sand">
          {tab('study', t('cardsStudy'))}
          {tab('browse', t('cardsBrowse'))}
        </div>
      </div>

      {mode === 'study' && (
        <div className="w-full flex items-center gap-3">
          <div className="flex-1 h-3 rounded-full bg-pb-sand overflow-hidden" aria-hidden="true">
            <div
              className="h-full rounded-full bg-pb-emerald transition-[width] duration-300"
              style={{ width: `${total === 0 ? 100 : Math.min(100, (done / total) * 100)}%` }}
            />
          </div>
          {current && (
            <span className="text-sm font-extrabold text-pb-text-light tabular-nums">
              {t('cardsLeft', { n: left })}
            </span>
          )}
          <button
            type="button"
            onClick={undo}
            disabled={history.length === 0}
            aria-label={t('cardsUndo')}
            title={`${t('cardsUndo')} (Z)`}
            className="h-10 px-3 rounded-full bg-white border-2 border-pb-line text-sm font-extrabold text-pb-dark inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-default"
          >
            <FontAwesomeIcon icon={faRotateLeft} />
            <span className="hidden sm:inline">{t('cardsUndo')}</span>
          </button>
        </div>
      )}

      {shown ? (
        <>
          <DeckCard
            key={shown.id}
            card={shown}
            flipped={flipped}
            onFlip={() => setFlipped((f) => !f)}
            onSpeak={speakIt}
            flipLabel={t('cardsFlip')}
            listenLabel={t('cardsListen')}
          />
          {mode === 'browse' ? (
            <div className="w-full max-w-md flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => move(-1)}
                disabled={index === 0}
                aria-label={t('cardsPrev')}
                className="w-14 h-14 rounded-full bg-white border-2 border-pb-line shadow-soft flex items-center justify-center cursor-pointer disabled:opacity-40"
              >
                <FontAwesomeIcon icon={faChevronLeft} />
              </button>
              <div className="flex flex-col items-center gap-1">
                <span className="text-sm font-extrabold text-pb-dark tabular-nums">
                  {Math.min(index + 1, browseIds.length)} / {browseIds.length}
                </span>
                <button
                  type="button"
                  onClick={shuffle}
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-pb-text-light cursor-pointer"
                >
                  <FontAwesomeIcon icon={faShuffle} />
                  {t('cardsShuffle')}
                </button>
              </div>
              <button
                type="button"
                onClick={() => move(1)}
                disabled={index >= browseIds.length - 1}
                aria-label={t('cardsNext')}
                className="w-14 h-14 rounded-full bg-white border-2 border-pb-line shadow-soft flex items-center justify-center cursor-pointer disabled:opacity-40"
              >
                <FontAwesomeIcon icon={faChevronRight} />
              </button>
            </div>
          ) : flipped ? (
            <div className="w-full max-w-md flex flex-col gap-2">
              <p className="text-center text-sm font-bold text-pb-text-light">
                {t('cardsFlipped')}
              </p>
              <div className="grid grid-cols-3 gap-3">
                {GRADES.map((g) => {
                  const days = nextIntervalDays(states[shown.id], g.grade)
                  return (
                    <button
                      key={g.grade}
                      type="button"
                      onClick={() => answer(g.grade)}
                      className={`min-h-16 rounded-2xl font-black text-base border-2 cursor-pointer transition active:scale-95 flex flex-col items-center justify-center ${g.tone}`}
                    >
                      {t(g.label)}
                      <span className="text-[11px] font-bold opacity-70">
                        {days === 0 ? t('cardsToday') : t('cardsInDays', { n: days })}
                      </span>
                    </button>
                  )
                })}
              </div>
              <p className="text-center text-xs font-semibold text-pb-text-light">
                {t('cardsGradeHelp')}
              </p>
            </div>
          ) : (
            <p className="text-sm font-bold text-pb-text-light">{t('cardsFlip')}</p>
          )}
          <p className="hidden lg:block text-xs font-semibold text-pb-text-light/70">
            {mode === 'browse' ? t('cardsKeysBrowse') : t('cardsKeys')}
          </p>
        </>
      ) : (
        <div className="flex flex-col items-center gap-4 text-center py-4">
          <Mascot mood="celebrate" size="lg" />
          <h2 className="text-2xl font-black text-pb-dark">{t('cardsDoneTitle')}</h2>
          <p className="text-sm font-semibold text-pb-text-light max-w-sm">{t('cardsDoneBody')}</p>
          {stats.new > 0 && (
            <Button variant="secondary" onClick={() => startSession(NEW_PER_SESSION)}>
              {t('cardsMoreNew', { n: Math.min(NEW_PER_SESSION, stats.new) })}
            </Button>
          )}
          <Button onClick={() => navigate('/learn')}>{t('cardsGoLearn')}</Button>
        </div>
      )}

      <div className="flex flex-col items-center gap-1.5">
        <div className="flex gap-2 flex-wrap justify-center">
          {(
            [
              ['cardsNew', stats.new],
              ['cardsLearning', stats.learning],
              ['cardsMastered', stats.mastered],
            ] as const
          ).map(([key, n]) => (
            <span
              key={key}
              className="px-3 py-1 rounded-full bg-white border-2 border-pb-line text-xs font-extrabold text-pb-dark"
            >
              {t(key)}: {n}
            </span>
          ))}
        </div>
        <p className="text-[11px] font-semibold text-pb-text-light">{t('cardsMasteredHint')}</p>
      </div>
    </Shell>
  )
}
