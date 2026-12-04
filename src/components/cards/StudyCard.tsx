import { motion, useMotionValue, useTransform, type PanInfo } from 'motion/react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faVolumeHigh } from '@fortawesome/free-solid-svg-icons'
import type { Card } from '../../cards/deck'
import type { Grade } from '../../cards/srs'
import { cn } from '../../utils/cn'
import { cardVariants, type ExitDir } from '../../cards/swipe'

/** How far (px) or how fast a drag has to go to count as a swipe. */
const SWIPE_DISTANCE = 90
const SWIPE_SPEED = 500

interface StudyCardProps {
  card: Card
  flipped: boolean
  onFlip: () => void
  onSpeak: (text: string, lang: string) => void
  /** A swipe (or tap on a grade button) decided the card. */
  onSwipe: (g: Grade) => void
  labels: {
    flip: string
    listen: string
    know: string
    learning: string
    easy: string
    example: string
  }
  /** Direction the card leaves in; set by the parent so buttons and swipes animate alike. */
  exitDir: ExitDir
}

const face =
  'absolute inset-0 rounded-3xl p-5 sm:p-8 shadow-elevated border-2 flex flex-col items-center justify-center gap-3 text-center overflow-hidden'
const hidden = { backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' } as const

function SpeakButton({
  label,
  onClick,
  tone,
}: {
  label: string
  onClick: () => void
  tone: 'amber' | 'emerald'
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      onPointerDownCapture={(e) => e.stopPropagation()}
      className={cn(
        'w-12 h-12 rounded-full flex items-center justify-center cursor-pointer active:scale-90 transition',
        tone === 'amber'
          ? 'bg-pb-amber/15 text-pb-amber-ink hover:bg-pb-amber/25'
          : 'bg-pb-emerald/15 text-pb-emerald hover:bg-pb-emerald/25',
      )}
    >
      <FontAwesomeIcon icon={faVolumeHigh} />
    </button>
  )
}

/**
 * One flashcard you can flip (tap) and swipe: right = I know it, left = still learning, up = too easy.
 * The front holds the word being learned, the back its translation and an example with both languages
 * clearly labelled. Both sides have a speaker button.
 */
export function StudyCard({
  card,
  flipped,
  onFlip,
  onSpeak,
  onSwipe,
  labels,
  exitDir,
}: StudyCardProps) {
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const rotate = useTransform(x, [-220, 0, 220], [-10, 0, 10])
  const knowOpacity = useTransform(x, [20, 110], [0, 1])
  const learnOpacity = useTransform(x, [-110, -20], [1, 0])
  const easyOpacity = useTransform(y, [-110, -20], [1, 0])

  const onDragEnd = (_: PointerEvent | MouseEvent | TouchEvent, info: PanInfo) => {
    const { offset, velocity } = info
    if (offset.y < -SWIPE_DISTANCE && Math.abs(offset.y) > Math.abs(offset.x)) onSwipe('easy')
    else if (offset.x > SWIPE_DISTANCE || velocity.x > SWIPE_SPEED) onSwipe('good')
    else if (offset.x < -SWIPE_DISTANCE || velocity.x < -SWIPE_SPEED) onSwipe('again')
  }

  return (
    <motion.div
      role="button"
      tabIndex={0}
      aria-pressed={flipped}
      aria-label={`${card.front.text}. ${labels.flip}`}
      variants={cardVariants}
      custom={exitDir}
      initial="enter"
      animate="center"
      exit="exit"
      drag
      dragSnapToOrigin
      dragElastic={0.85}
      dragMomentum={false}
      onDragEnd={onDragEnd}
      onTap={onFlip}
      onKeyDown={(e) => {
        // Keys pressed on a nested control (the speaker buttons) belong to that control.
        if (e.target !== e.currentTarget) return
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onFlip()
        }
      }}
      style={{ x, y, rotate, touchAction: 'none' }}
      className="relative w-full max-w-md mx-auto perspective-midrange cursor-grab active:cursor-grabbing select-none rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pb-amber"
    >
      <motion.div
        className="relative w-full h-[48dvh] min-h-72 max-h-112 sm:h-80"
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
        style={{ transformStyle: 'preserve-3d' }}
      >
        <div className={cn(face, 'bg-white border-pb-line')} style={hidden}>
          <span className="rounded-full bg-pb-sand px-2.5 py-0.5 text-[11px] font-black uppercase tracking-widest text-pb-text-light">
            {card.front.lang}
          </span>
          <h2 className="text-4xl sm:text-5xl font-black tracking-tight text-pb-dark break-words">
            {card.front.text}
          </h2>
          {card.ipa && <p className="text-base font-semibold text-pb-text-light">{card.ipa}</p>}
          <SpeakButton
            label={labels.listen}
            tone="amber"
            onClick={() => onSpeak(card.front.text, card.front.lang)}
          />
        </div>

        <div
          className={cn(face, 'bg-orange-50 border-orange-200')}
          style={{ ...hidden, transform: 'rotateY(180deg)' }}
        >
          <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-black uppercase tracking-widest text-pb-text-light">
            {card.back.lang}
          </span>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-pb-emerald break-words">
            {card.back.text}
          </h2>
          <SpeakButton
            label={labels.listen}
            tone="emerald"
            onClick={() => onSpeak(card.back.text, card.back.lang)}
          />
          {card.example && (
            <div className="mt-1 w-full rounded-2xl bg-white/80 border-2 border-orange-100 px-4 py-3 text-left">
              <p className="text-[11px] font-black uppercase tracking-widest text-pb-text-light">
                {labels.example}
              </p>
              <p className="mt-1 text-base sm:text-lg font-extrabold text-pb-dark leading-snug">
                <span className="mr-1.5 text-[10px] font-black text-pb-amber-ink">
                  {card.front.lang.toUpperCase()}
                </span>
                {card.example.target}
              </p>
              <p className="mt-0.5 text-sm sm:text-base font-bold text-pb-dark/75 leading-snug">
                <span className="mr-1.5 text-[10px] font-black text-pb-emerald">
                  {card.back.lang.toUpperCase()}
                </span>
                {card.example.source}
              </p>
            </div>
          )}
        </div>
      </motion.div>

      {/* Verdict stamps that fade in while dragging. */}
      <motion.span
        aria-hidden
        style={{ opacity: knowOpacity }}
        className="pointer-events-none absolute left-4 top-4 rounded-xl border-4 border-pb-success px-3 py-1 text-lg font-black uppercase text-pb-success -rotate-12 bg-white/80"
      >
        {labels.know}
      </motion.span>
      <motion.span
        aria-hidden
        style={{ opacity: learnOpacity }}
        className="pointer-events-none absolute right-4 top-4 rounded-xl border-4 border-orange-500 px-3 py-1 text-lg font-black uppercase text-orange-600 rotate-12 bg-white/80"
      >
        {labels.learning}
      </motion.span>
      <motion.span
        aria-hidden
        style={{ opacity: easyOpacity }}
        className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-4 rounded-xl border-4 border-sky-500 px-3 py-1 text-lg font-black uppercase text-sky-600 bg-white/80"
      >
        {labels.easy}
      </motion.span>
    </motion.div>
  )
}
