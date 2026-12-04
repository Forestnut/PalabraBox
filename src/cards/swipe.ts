// How a flashcard leaves the stack: it flies off the way it was graded.

import type { Grade } from './srs'

/** Direction a card leaves in: right = known, left = still learning, up = too easy. */
export type ExitDir = 'left' | 'right' | 'up'
export const exitDirFor = (g: Grade): ExitDir =>
  g === 'again' ? 'left' : g === 'easy' ? 'up' : 'right'

/** Variants for AnimatePresence: the leaving card flies off the way it was graded. */
export const cardVariants = {
  enter: { opacity: 0, scale: 0.94, y: 18 },
  center: { opacity: 1, scale: 1, x: 0, y: 0, rotate: 0 },
  exit: (dir: ExitDir) => ({
    opacity: 0,
    x: dir === 'left' ? -420 : dir === 'right' ? 420 : 0,
    y: dir === 'up' ? -420 : 0,
    rotate: dir === 'left' ? -14 : dir === 'right' ? 14 : 0,
    transition: { duration: 0.28, ease: 'easeIn' as const },
  }),
}
