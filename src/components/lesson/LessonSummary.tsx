import { useEffect } from 'react'
import { motion } from 'motion/react'
import { useCountUp } from '../../hooks/useCountUp'
import { fireConfetti } from '../../utils/celebrate'
import type { LessonSummary as Summary } from '../../course/lessonMachine'
import type { StringKey } from '../../course/strings'
import { Button } from '../ui/Button'
import { Mascot } from '../ui/Mascot'
import { SpeechBubble } from '../ui/SpeechBubble'

interface LessonSummaryProps {
  summary: Summary
  title: string | null
  /** Heading override, e.g. for a practice session. */
  heading?: StringKey
  onBack: () => void
  onNext: (() => void) | null
  /** Shown to guests: opens the "save your progress" sheet. */
  onSaveProgress?: (() => void) | null
  t: (key: StringKey) => string
}

export function LessonSummary({
  summary,
  title,
  heading = 'summaryTitle',
  onBack,
  onNext,
  onSaveProgress,
  t,
}: LessonSummaryProps) {
  const percent = Math.round(summary.accuracy * 100)
  const shownPercent = useCountUp(percent)
  const great = percent >= 80 && summary.total > 0

  useEffect(() => {
    if (!great) return
    const id = window.setTimeout(fireConfetti, 350)
    return () => window.clearTimeout(id)
  }, [great])
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-6 px-5 py-10 text-center">
      <div className="flex flex-col items-center gap-3">
        <SpeechBubble>{t(percent >= 80 ? 'boxikSummaryGreat' : 'boxikSummaryOk')}</SpeechBubble>
        <motion.div
          initial={{ scale: 0.5, y: 30 }}
          animate={{ scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 12 }}
        >
          <Mascot mood={percent >= 80 ? 'celebrate' : 'happy'} size="xl" />
        </motion.div>
      </div>
      <div>
        <h1 className="text-3xl sm:text-4xl font-black text-pb-dark">{t(heading)}</h1>
        {title && <p className="mt-1 text-lg font-bold text-pb-text-light">{title}</p>}
      </div>
      <div className="grid grid-cols-2 gap-3 w-full max-w-sm">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.15 }}
          className="rounded-2xl bg-amber-50 ring-2 ring-amber-200 p-4"
        >
          <p className="text-xs font-black uppercase tracking-widest text-pb-amber-ink">
            {t('accuracy')}
          </p>
          <p className="text-3xl font-black text-pb-dark">{shownPercent}%</p>
        </motion.div>
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.25 }}
          className="rounded-2xl bg-emerald-50 ring-2 ring-emerald-200 p-4"
        >
          <p className="text-xs font-black uppercase tracking-widest text-pb-emerald">
            {t('mistakes')}
          </p>
          <p className="text-3xl font-black text-pb-dark">{summary.missed.length}</p>
        </motion.div>
      </div>
      <div className="flex flex-col sm:flex-row gap-3 w-full max-w-md">
        {onNext && (
          <Button size="lg" className="flex-1 whitespace-nowrap" onClick={onNext} autoFocus>
            {t('nextLesson')}
          </Button>
        )}
        <Button
          size="lg"
          variant={onNext ? 'ghost' : 'primary'}
          className="flex-1"
          onClick={onBack}
        >
          {t('backToPath')}
        </Button>
      </div>
      {onSaveProgress && (
        <button
          type="button"
          onClick={onSaveProgress}
          className="text-sm font-extrabold text-pb-amber-ink underline underline-offset-4 cursor-pointer"
        >
          {t('saveProgress')}
        </button>
      )}
    </div>
  )
}
