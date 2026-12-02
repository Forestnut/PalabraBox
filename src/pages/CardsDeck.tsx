import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageTransition } from '../components/layout/PageTransition'
import { ScreenWrapper } from '../components/layout/ScreenWrapper'
import { BackButton } from '../components/layout/BackButton'
import { DeckCard } from '../components/cards/DeckCard'
import { Button } from '../components/ui/Button'
import { Mascot } from '../components/ui/Mascot'
import { DEFAULT_UI_LANG } from '../course/api'
import { stringsFor } from '../course/strings'
import { dueIds, summarize, type Grade } from '../cards/srs'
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
    tone: 'bg-red-50 text-red-700 ring-red-200 hover:bg-red-100',
  },
  {
    grade: 'good',
    key: '2',
    label: 'cardsGood',
    tone: 'bg-amber-50 text-amber-800 ring-amber-200 hover:bg-amber-100',
  },
  {
    grade: 'easy',
    key: '3',
    label: 'cardsEasy',
    tone: 'bg-emerald-50 text-emerald-800 ring-emerald-200 hover:bg-emerald-100',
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

export default function CardsDeck() {
  const t = stringsFor(DEFAULT_UI_LANG)
  const navigate = useNavigate()
  const deck = useDeck()
  const states = useCardsStore((s) => s.states)
  const review = useCardsStore((s) => s.review)
  const volume = useSettingsStore((s) => s.volume.tts)
  const rate = useSettingsStore((s) => s.speechSpeed)

  const cards = useMemo(() => (deck.status === 'ready' ? deck.cards : []), [deck])
  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards])
  const ids = useMemo(() => cards.map((c) => c.id), [cards])

  // The queue is rebuilt whenever the deck itself changes (e.g. server progress arrives after
  // sign-in); grading only edits it locally, so a study session is never reset mid-way.
  const [session, setSession] = useState<{ key: string; queue: string[]; total: number } | null>(
    null,
  )
  const [flipped, setFlipped] = useState(false)
  const idsKey = ids.join(',')

  if (deck.status === 'ready' && session?.key !== idsKey) {
    const q = dueIds(ids, useCardsStore.getState().states, new Date())
    setSession({ key: idsKey, queue: q, total: q.length })
    setFlipped(false)
  }
  const queue = session?.queue ?? null
  const total = session?.total ?? 0

  useEffect(() => cancelSpeech, [])

  const current = queue && queue.length > 0 ? byId.get(queue[0]) : undefined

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
      review(id, result)
      // A missed card comes back at the end of this session; the rest leave the queue.
      setSession((cur) =>
        cur ? { ...cur, queue: result === 'again' ? [...rest, id] : rest } : cur,
      )
      setFlipped(false)
    },
    [queue, review],
  )

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      if (target && /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(target.tagName)) return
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
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [current, flipped, answer])

  if (deck.status === 'loading') {
    return (
      <Shell>
        <div className="animate-pulse w-full max-w-md aspect-3/2 rounded-3xl bg-white/60 shadow-soft" />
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

  return (
    <Shell>
      <div className="w-full flex items-center gap-4">
        <BackButton fallbackUrl="/menu" />
        <div className="flex-1 h-3 rounded-full bg-black/6 overflow-hidden" aria-hidden="true">
          <div
            className="h-full rounded-full bg-pb-amber transition-[width] duration-300"
            style={{ width: `${total === 0 ? 100 : Math.min(100, (done / total) * 100)}%` }}
          />
        </div>
        {current && (
          <span className="text-sm font-extrabold text-pb-amber tabular-nums">
            {t('cardsLeft', { n: left })}
          </span>
        )}
      </div>

      {current ? (
        <>
          <DeckCard
            key={current.id}
            card={current}
            flipped={flipped}
            onFlip={() => setFlipped((f) => !f)}
            onSpeak={speakIt}
            flipLabel={t('cardsFlip')}
          />
          {flipped ? (
            <div className="w-full max-w-md flex flex-col gap-2">
              <p className="text-center text-sm font-bold text-pb-text-light">
                {t('cardsFlipped')}
              </p>
              <div className="grid grid-cols-3 gap-3">
                {GRADES.map((g) => (
                  <button
                    key={g.grade}
                    type="button"
                    onClick={() => answer(g.grade)}
                    className={`h-14 rounded-2xl font-black text-base ring-1 cursor-pointer transition active:scale-95 ${g.tone}`}
                  >
                    {t(g.label)}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm font-bold text-pb-text-light">{t('cardsFlip')}</p>
          )}
          <p className="hidden lg:block text-xs font-semibold text-pb-text-light/70">
            {t('cardsKeys')}
          </p>
        </>
      ) : (
        <div className="flex flex-col items-center gap-4 text-center py-4">
          <Mascot mood="celebrate" size="lg" />
          <h2 className="text-2xl font-black text-pb-dark">{t('cardsDoneTitle')}</h2>
          <p className="text-sm font-semibold text-pb-text-light max-w-sm">{t('cardsDoneBody')}</p>
          <Button onClick={() => navigate('/learn')}>{t('cardsGoLearn')}</Button>
        </div>
      )}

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
            className="px-3 py-1 rounded-full bg-white/70 ring-1 ring-black/5 text-xs font-extrabold text-pb-dark"
          >
            {t(key)}: {n}
          </span>
        ))}
      </div>
    </Shell>
  )
}
