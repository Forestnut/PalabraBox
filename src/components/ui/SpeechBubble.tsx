import { motion } from 'motion/react'
import { cn } from '../../utils/cn'

/** A speech bubble with its tail pointing down at Boxik; pops in with a little spring. */
export function SpeechBubble({
  children,
  className,
  delay = 0.3,
}: {
  children: React.ReactNode
  className?: string
  delay?: number
}) {
  return (
    <motion.p
      initial={{ opacity: 0, y: 8, scale: 0.85 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 380, damping: 20, delay }}
      className={cn(
        'relative max-w-xs rounded-2xl bg-white border-2 border-pb-line shadow-soft px-4 py-2 text-center text-sm font-extrabold text-pb-dark',
        // tail
        'after:content-[""] after:absolute after:left-1/2 after:top-full after:-translate-x-1/2 after:-mt-1.5 after:w-3 after:h-3 after:rotate-45 after:bg-white after:border-b-2 after:border-r-2 after:border-pb-line',
        className,
      )}
    >
      {children}
    </motion.p>
  )
}
