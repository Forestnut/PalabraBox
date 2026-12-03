import type { ReactNode } from 'react'
import { Mascot, type MascotMood } from '../ui/Mascot'
import { cn } from '../../utils/cn'

interface PromptBubbleProps {
  mood: MascotMood
  children: ReactNode
  className?: string
}

/** Boxik "asks" the exercise: the prompt sits in a speech bubble next to him. Fills the desktop width. */
export function PromptBubble({ mood, children, className }: PromptBubbleProps) {
  return (
    <div className={cn('flex items-center gap-3 sm:gap-6 w-full', className)}>
      <div className="shrink-0 -ml-2 sm:ml-0">
        <div className="sm:hidden">
          <Mascot mood={mood} size="sm" />
        </div>
        <div className="hidden sm:block">
          <Mascot mood={mood} size="lg" />
        </div>
      </div>
      <div className="relative flex-1 min-w-0 rounded-2xl bg-white px-5 py-4 sm:px-7 sm:py-6 shadow-glass border-2 border-pb-line">
        <span className="absolute top-1/2 -left-2 w-4 h-4 -translate-y-1/2 rotate-45 bg-white border-2 border-pb-line [clip-path:polygon(0_0,0_100%,100%_100%)]" />
        {children}
      </div>
    </div>
  )
}
