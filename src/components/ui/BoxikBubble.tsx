import { AnimatePresence, motion } from 'motion/react'
import { useUiLang } from '../../course/useUiLang'
import type { Line } from '../../boxik/lines'

/**
 * Boxik's speech bubble: it sits up and to the right of him with its tail pointing back down at him, and
 * is only there while he is talking.
 */
export function BoxikBubble({ line }: { line: Line | null }) {
  const { t } = useUiLang()
  return (
    <AnimatePresence>
      {line && (
        <motion.p
          key={`${line.key}`}
          role="status"
          initial={{ opacity: 0, scale: 0.7, x: -12, y: 10 }}
          animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
          exit={{ opacity: 0, scale: 0.85, y: -4 }}
          transition={{ type: 'spring', stiffness: 380, damping: 22 }}
          style={{ transformOrigin: 'bottom left' }}
          className={
            'pointer-events-none absolute z-20 left-[62%] bottom-[78%] w-max max-w-[10.5rem] sm:max-w-[13rem] ' +
            'rounded-2xl rounded-bl-md bg-white border-2 border-pb-line shadow-soft px-3 py-2 text-left text-xs sm:text-sm font-extrabold leading-snug text-pb-dark ' +
            'after:content-[""] after:absolute after:left-4 after:top-full after:-mt-1.5 after:w-3 after:h-3 after:rotate-45 after:bg-white after:border-b-2 after:border-r-2 after:border-pb-line'
          }
        >
          {t(line.key, line.vars)}
        </motion.p>
      )}
    </AnimatePresence>
  )
}
