import { motion } from 'motion/react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faVolumeHigh } from '@fortawesome/free-solid-svg-icons'
import type { Card } from '../../cards/deck'
import { cn } from '../../utils/cn'

interface DeckCardProps {
  card: Card
  flipped: boolean
  onFlip: () => void
  onSpeak: (text: string, lang: string) => void
  flipLabel: string
  listenLabel: string
}

const face =
  'absolute inset-0 rounded-2xl bg-white p-6 sm:p-8 shadow-elevated border-2 border-pb-line flex flex-col items-center justify-center gap-3 text-center'
const hidden = { backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' } as const

/** Two-sided card: the English (target) word in front, the Spanish (source) word and an example behind. */
export function DeckCard({
  card,
  flipped,
  onFlip,
  onSpeak,
  flipLabel,
  listenLabel,
}: DeckCardProps) {
  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={flipped}
      aria-label={`${card.front.text}. ${flipLabel}`}
      onClick={onFlip}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onFlip()
        }
      }}
      className="w-full max-w-md mx-auto perspective-midrange cursor-pointer select-none rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pb-amber"
    >
      <motion.div
        className="relative w-full aspect-4/3 sm:aspect-3/2"
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
        style={{ transformStyle: 'preserve-3d' }}
      >
        <div className={face} style={hidden}>
          <h2 className="text-4xl sm:text-5xl font-black tracking-tight text-pb-dark">
            {card.front.text}
          </h2>
          {card.ipa && <p className="text-base font-semibold text-pb-text-light">{card.ipa}</p>}
          <button
            type="button"
            aria-label={listenLabel}
            onClick={(e) => {
              e.stopPropagation()
              onSpeak(card.front.text, card.front.lang)
            }}
            className="mt-1 w-12 h-12 rounded-full bg-pb-amber/15 text-pb-amber-ink flex items-center justify-center cursor-pointer hover:bg-pb-amber/25 active:scale-95 transition"
          >
            <FontAwesomeIcon icon={faVolumeHigh} />
          </button>
        </div>

        <div
          className={cn(face, 'bg-orange-50')}
          style={{ ...hidden, transform: 'rotateY(180deg)' }}
        >
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-pb-emerald">
            {card.back.text}
          </h2>
          {card.example && (
            <div className="mt-2 flex flex-col gap-1">
              <p className="text-base sm:text-lg font-bold text-pb-dark">{card.example.target}</p>
              <p className="text-sm font-semibold text-pb-text-light">{card.example.source}</p>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  )
}
