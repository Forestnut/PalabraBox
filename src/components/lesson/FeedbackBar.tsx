import { AnimatePresence, motion } from 'motion/react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCircleCheck, faCircleXmark } from '@fortawesome/free-solid-svg-icons'
import type { Speakable } from '../../course/exercises'
import type { StringKey } from '../../course/strings'
import { cn } from '../../utils/cn'
import { Button } from '../ui/Button'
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
  t: (key: StringKey) => string
}

/** Bottom bar: "Check" while answering, then a green/red sheet with the answer and "Continue". */
export function FeedbackBar({ feedback, canCheck, onCheck, onContinue, t }: FeedbackBarProps) {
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
              <FontAwesomeIcon
                icon={feedback.correct ? faCircleCheck : faCircleXmark}
                className={cn(
                  'text-3xl mt-0.5',
                  feedback.correct ? 'text-pb-success' : 'text-pb-error',
                )}
              />
              <div className="min-w-0">
                <p
                  className={cn(
                    'text-xl font-black',
                    feedback.correct ? 'text-emerald-700' : 'text-red-600',
                  )}
                >
                  {feedback.correct ? t('correct') : t('wrong')}
                </p>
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
