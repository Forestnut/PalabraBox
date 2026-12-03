import { motion } from 'motion/react'
import { mascotMood } from '../../course/boxik'
import type { Explanation } from '../../course/types'
import type { StringKey } from '../../course/strings'
import { Mascot } from '../ui/Mascot'
import { RichText } from './RichText'
import { SpeakButton } from './SpeakButton'

interface ExplanationCardProps {
  explanation: Explanation
  sourceLang: string
  targetLang: string
  t: (key: StringKey) => string
}

/** One of Boxik's micro-lessons shown before the exercises. */
export function ExplanationCard({ explanation, targetLang, t }: ExplanationCardProps) {
  return (
    <motion.div
      key={explanation.id}
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.25 }}
      className="flex flex-col md:flex-row items-center md:items-start gap-4 md:gap-8 w-full"
    >
      <div className="shrink-0 md:hidden">
        <Mascot mood={mascotMood(explanation.boxik_mood)} size="md" />
      </div>
      <div className="shrink-0 hidden md:block">
        <Mascot mood={mascotMood(explanation.boxik_mood)} size="lg" />
      </div>
      <div className="relative w-full bg-white rounded-2xl p-5 sm:p-6 shadow-glass border-2 border-pb-line">
        <span className="hidden md:block absolute -left-2 top-10 w-4 h-4 rotate-45 bg-white border-pb-line [clip-path:polygon(0_0,0_100%,100%_100%)]" />
        <p className="text-xs font-black uppercase tracking-widest text-pb-amber-ink">
          {t('boxikSays')}
        </p>
        {explanation.title && (
          <h2 className="mt-1 text-xl sm:text-2xl font-black text-pb-dark leading-tight">
            {explanation.title}
          </h2>
        )}
        {explanation.body_md && (
          <p className="mt-3 text-base sm:text-lg leading-relaxed text-pb-dark/85">
            <RichText text={explanation.body_md} />
          </p>
        )}
        {explanation.examples && explanation.examples.length > 0 && (
          <ul className="mt-4 flex flex-col gap-2">
            {explanation.examples.map((ex, i) => (
              <li
                key={i}
                className="flex items-center gap-3 rounded-2xl bg-pb-bg px-3 py-2.5 border-2 border-pb-line"
              >
                <SpeakButton
                  speakable={{ text: ex.target, lang: targetLang }}
                  label={t('listen')}
                />
                <div className="min-w-0">
                  <p className="font-extrabold text-pb-dark leading-snug">{ex.target}</p>
                  <p className="text-sm text-pb-text-light leading-snug">{ex.source}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </motion.div>
  )
}
