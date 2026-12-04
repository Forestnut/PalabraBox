import { AnimatePresence, motion } from 'motion/react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faFire } from '@fortawesome/free-solid-svg-icons'
import type { Speakable } from '../../course/exercises'
import type { StringKey } from '../../course/strings'
import { cn } from '../../utils/cn'
import { Button } from '../ui/Button'
import { Mascot } from '../ui/Mascot'
import { SpeakButton } from './SpeakButton'

export interface Feedback {
  correct: boolean
  /** Accent or typo remark on an accepted typed answer. */
  note: string | null
  solution: string
  solutionAudio: Speakable | null
}

interface FeedbackBarProps {
  feedback: Feedback | null
  canCheck: boolean
  onCheck: () => void
  onContinue: () => void
  /** Answers right in a row, counting this one; Boxik cheers harder on longer runs. */
  streak?: number
  t: (key: StringKey, vars?: Record<string, string | number>) => string
}

/** Bottom bar: "Check" while answering, then a green/red sheet with the answer and "Continue". */
const CHEERS = ['cheer0', 'cheer1', 'cheer2', 'cheer3'] as const
const OOPS = ['oops0', 'oops1', 'oops2'] as const

/** A short line from Boxik; picked from the answer itself so it varies but never flickers on re-render. */
function boxikLine(feedback: Feedback, streak: number): StringKey {
  const pool = feedback.correct ? CHEERS : OOPS
  return pool[(streak + feedback.solution.length) % pool.length]
}

export function FeedbackBar({
  feedback,
  canCheck,
  onCheck,
  onContinue,
  streak = 0,
  t,
}: FeedbackBarProps) {
  return (
    <div
      className={cn(
        'shrink-0 w-full border-t-2 transition-colors duration-200',
        !feedback && 'bg-white/70 border-black/5',
        feedback?.correct && 'bg-emerald-50 border-emerald-200',
        feedback && !feedback.correct && 'bg-red-50 border-red-200',
      )}
    >
      <div className="max-w-3xl lg:max-w-4xl mx-auto px-5 sm:px-8 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] flex flex-col sm:flex-row sm:items-center gap-4">
        <AnimatePresence mode="wait">
          {feedback && (
            <motion.div
              key="feedback"
              role="status"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex-1 flex items-start gap-3 min-w-0"
            >
              <motion.div
                key={`${feedback.correct}-${streak}`}
                initial={{ scale: 0.4, rotate: feedback.correct ? -12 : 8 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 520, damping: 14 }}
                className="shrink-0 -my-1"
              >
                <Mascot
                  size="sm"
                  mood={feedback.correct ? (streak >= 3 ? 'celebrate' : 'happy') : 'wrong'}
                />
              </motion.div>
              <div className="min-w-0">
                <p
                  className={cn(
                    'text-xl font-black',
                    feedback.correct ? 'text-emerald-700' : 'text-red-600',
                  )}
                >
                  {feedback.correct ? t('correct') : t('wrong')}
                </p>
                <p className="text-sm font-bold text-pb-text-light">
                  {t(boxikLine(feedback, streak))}
                </p>
                {feedback.correct && streak >= 3 && (
                  <motion.span
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 16, delay: 0.1 }}
                    className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-black text-pb-amber-ink"
                  >
                    <FontAwesomeIcon icon={faFire} />
                    {t('combo', { n: streak })}
                  </motion.span>
                )}
                {feedback.note && <p className="font-bold text-emerald-800/80">{feedback.note}</p>}
                {!feedback.correct && (
                  <p className="font-bold text-red-700/90">
                    {t('correctAnswer')} <span className="text-red-800">{feedback.solution}</span>
                  </p>
                )}
              </div>
              {feedback.solutionAudio && (
                <SpeakButton
                  speakable={feedback.solutionAudio}
                  label={t('listen')}
                  className="ml-auto"
                />
              )}
            </motion.div>
          )}
        </AnimatePresence>
        <div className={cn('sm:w-56 sm:ml-auto', !feedback && 'sm:ml-auto')}>
          {feedback ? (
            <Button
              className="w-full"
              size="lg"
              variant={feedback.correct ? 'secondary' : 'danger'}
              onClick={onContinue}
              autoFocus
            >
              {t('continue')}
            </Button>
          ) : (
            <Button className="w-full" size="lg" disabled={!canCheck} onClick={onCheck}>
              {t('check')}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
