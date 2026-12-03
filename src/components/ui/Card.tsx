import type { ReactNode } from 'react'
import { cn } from '../../utils/cn'

interface CardProps {
  children: ReactNode
  className?: string
  /** When true, card responds to hover (lift) and active (press). */
  interactive?: boolean
  /** Optional click handler for interactive cards */
  onClick?: () => void
}

export function Card({ children, className, interactive = false, onClick }: CardProps) {
  return (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      className={cn(
        'bg-white rounded-2xl p-6 border-2 border-pb-line',
        'shadow-glass',
        interactive &&
          'transition-all duration-200 ease-out cursor-pointer hover:border-pb-amber/40 active:translate-y-0.5',
        className,
      )}
    >
      {children}
    </div>
  )
}
