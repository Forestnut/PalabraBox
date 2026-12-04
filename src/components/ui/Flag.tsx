import { useId } from 'react'
import { cn } from '../../utils/cn'

/** Simplified flags drawn as SVG (no emoji, so they look the same on every device). */
export function Flag({ lang, className }: { lang: string; className?: string }) {
  const clip = useId()
  return (
    <svg
      viewBox="0 0 60 40"
      aria-hidden="true"
      className={cn('shrink-0 rounded-md bg-white ring-2 ring-black/10', className)}
    >
      <defs>
        <clipPath id={clip}>
          <rect width="60" height="40" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        {lang === 'es' && (
          <>
            <rect width="60" height="40" fill="#c60b1e" />
            <rect y="10" width="60" height="20" fill="#ffc400" />
          </>
        )}
        {lang === 'pl' && (
          <>
            <rect width="60" height="20" fill="#ffffff" />
            <rect y="20" width="60" height="20" fill="#dc143c" />
          </>
        )}
        {lang === 'en' && (
          <>
            <rect width="60" height="40" fill="#012169" />
            <path d="M0 0 60 40M60 0 0 40" stroke="#ffffff" strokeWidth="8" />
            <path d="M0 0 60 40M60 0 0 40" stroke="#c8102e" strokeWidth="3" />
            <path d="M30 0v40M0 20h60" stroke="#ffffff" strokeWidth="13" />
            <path d="M30 0v40M0 20h60" stroke="#c8102e" strokeWidth="8" />
          </>
        )}
        {!['es', 'pl', 'en'].includes(lang) && <rect width="60" height="40" fill="#cbd5e1" />}
      </g>
    </svg>
  )
}

/**
 * A course badge: the language being learned, large, with the learner's own language as a small flag
 * in the corner (the same idea as other learning apps' course pickers).
 */
export function CourseFlag({
  source,
  target,
  size = 'md',
}: {
  source: string
  target: string
  size?: 'sm' | 'md'
}) {
  const big = size === 'sm' ? 'w-8 h-6' : 'w-12 h-8'
  const small = size === 'sm' ? 'w-4 h-3 -right-1.5 -bottom-1.5' : 'w-6 h-4 -right-2 -bottom-2'
  return (
    <span className="relative inline-flex shrink-0" aria-hidden="true">
      <Flag lang={target} className={big} />
      <Flag lang={source} className={cn('absolute', small)} />
    </span>
  )
}
