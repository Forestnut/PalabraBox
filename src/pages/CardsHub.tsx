import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faChevronRight, faPlay } from '@fortawesome/free-solid-svg-icons'
import { PageTransition } from '../components/layout/PageTransition'
import { ScreenWrapper } from '../components/layout/ScreenWrapper'
import { BackButton } from '../components/layout/BackButton'
import { Button } from '../components/ui/Button'
import { Mascot } from '../components/ui/Mascot'
import { useUiLang } from '../course/useUiLang'
import { unitIcon } from '../course/unitIcons'
import { dueIds, summarize } from '../cards/srs'
import { useDeck } from '../cards/useDeck'
import { useCardsStore } from '../store/cardsStore'
import { cn } from '../utils/cn'

/** Chapter colours, the same rotation as the course path. */
const BANDS = ['bg-[#2f6f5e]', 'bg-[#a8561b]', 'bg-[#3b5c8a]', 'bg-[#8a3b5c]']

/** Stacked bar: mastered / learning / not studied yet. */
function SetBar({
  mastered,
  learning,
  total,
}: {
  mastered: number
  learning: number
  total: number
}) {
  const pct = (n: number) => `${total === 0 ? 0 : (n / total) * 100}%`
  return (
    <div className="h-2.5 rounded-full bg-pb-sand overflow-hidden flex" aria-hidden="true">
      <div className="h-full bg-pb-emerald" style={{ width: pct(mastered) }} />
      <div className="h-full bg-pb-amber" style={{ width: pct(learning) }} />
    </div>
  )
}

export default function CardsHub() {
  const { t } = useUiLang()
  const navigate = useNavigate()
  const deck = useDeck()
  const states = useCardsStore((s) => s.states)

  const ready = deck.status === 'ready'
  const cards = useMemo(() => (deck.status === 'ready' ? deck.cards : []), [deck])
  const sets = useMemo(() => (deck.status === 'ready' ? deck.sets : []), [deck])
  const ids = useMemo(() => cards.map((c) => c.id), [cards])
  // Cards already studied and due again; unseen ones belong to their set, not to "today's review".
  const due = useMemo(() => dueIds(ids, states, new Date(), 0).length, [ids, states])

  return (
    <PageTransition>
      <ScreenWrapper className="flex flex-col gap-5 py-6 max-w-2xl">
        <div className="flex items-center gap-4">
          <BackButton fallbackUrl="/menu" />
          <h1 className="text-2xl font-black text-pb-dark tracking-tight">{t('cardsHubTitle')}</h1>
        </div>

        {deck.status === 'loading' && (
          <div className="flex flex-col gap-3" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="animate-pulse h-24 rounded-2xl bg-white border-2 border-pb-line"
              />
            ))}
          </div>
        )}

        {deck.status === 'error' && (
          <div className="flex flex-col items-center gap-4 py-10">
            <p role="alert" className="font-bold text-pb-error">
              {t('loadError')}
            </p>
            <Button onClick={deck.retry}>{t('retry')}</Button>
          </div>
        )}

        {ready && cards.length === 0 && (
          <div className="flex flex-col items-center gap-4 py-10 text-center">
            <Mascot mood="sleeping" size="lg" />
            <p className="font-bold text-pb-text-light max-w-sm">{t('cardsEmpty')}</p>
            <Button onClick={() => navigate('/learn')}>{t('cardsGoLearn')}</Button>
          </div>
        )}

        {ready && cards.length > 0 && (
          <>
            <section className="rounded-3xl bg-white border-2 border-pb-line shadow-glass p-5 flex items-center gap-4">
              <Mascot mood={due > 0 ? 'happy' : 'sleeping'} size="sm" />
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-black text-pb-dark leading-tight">
                  {t('cardsReviewTitle')}
                </h2>
                <p className="mt-0.5 text-sm font-semibold text-pb-text-light">
                  {due > 0 ? t('cardsReviewDue', { n: due }) : t('cardsReviewNone')}
                </p>
              </div>
              {due > 0 && (
                <Button onClick={() => navigate('/cards/review')}>
                  <FontAwesomeIcon icon={faPlay} />
                  {t('cardsReviewStart')}
                </Button>
              )}
            </section>

            <h2 className="mt-1 text-xs font-black uppercase tracking-widest text-pb-text-light">
              {t('cardsSets')}
            </h2>
            <ul className="flex flex-col gap-3">
              {sets.map((set) => {
                const s = summarize(set.cardIds, states)
                return (
                  <li key={set.id}>
                    <button
                      type="button"
                      onClick={() => navigate(`/cards/set/${set.id}`)}
                      className="w-full text-left rounded-2xl bg-white border-2 border-pb-line shadow-soft p-4 flex items-center gap-4 cursor-pointer hover:shadow-glass active:scale-[0.99] transition"
                    >
                      <span
                        className={cn(
                          'w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center text-white text-lg',
                          BANDS[(set.index - 1) % BANDS.length],
                        )}
                      >
                        <FontAwesomeIcon icon={unitIcon(set.iconKey)} />
                      </span>
                      <span className="min-w-0 flex-1 flex flex-col gap-1.5">
                        <span className="text-base font-extrabold text-pb-dark leading-tight truncate">
                          {set.title}
                        </span>
                        <SetBar
                          mastered={s.mastered}
                          learning={s.learning}
                          total={set.cardIds.length}
                        />
                        <span className="text-xs font-bold text-pb-text-light">
                          {t('cardsSetCount', { n: set.cardIds.length })} ·{' '}
                          {t('cardsSetMastered', { n: s.mastered })}
                        </span>
                      </span>
                      <FontAwesomeIcon icon={faChevronRight} className="text-pb-text-light/60" />
                    </button>
                  </li>
                )
              })}
            </ul>
            <p className="text-center text-xs font-semibold text-pb-text-light">
              {t('cardsMoreSets')}
            </p>
          </>
        )}
      </ScreenWrapper>
    </PageTransition>
  )
}
