import { useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faShieldHalved } from '@fortawesome/free-solid-svg-icons'
import type { stringsFor } from '../../course/strings'

type Strings = ReturnType<typeof stringsFor>

interface AdminLessonBarProps {
  t: Strings
  /** The correct answer of the current exercise, when one is showing. */
  solution: string | null
  canPass: boolean
  onPass: () => void
  onFinish: () => void
}

/**
 * Owner-only test shortcuts inside a lesson; only rendered for users the server knows as admins.
 * A shield button in the lesson header opens a small menu, so the tools cost no screen space
 * while you play (important on phones).
 */
export function AdminLessonBar({ t, solution, canPass, onPass, onFinish }: AdminLessonBarProps) {
  const [open, setOpen] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const item =
    'w-full text-left rounded-lg px-3 py-2.5 text-sm font-bold text-pb-dark cursor-pointer hover:bg-black/5 disabled:opacity-40 disabled:cursor-default'
  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={t('adminBadge')}
        aria-expanded={open}
        className="w-10 h-10 rounded-full flex items-center justify-center bg-pb-dark text-white text-sm cursor-pointer active:translate-y-0.5"
      >
        <FontAwesomeIcon icon={faShieldHalved} />
      </button>
      {open && (
        <div
          role="menu"
          aria-label={t('adminBadge')}
          className="absolute right-0 top-12 z-40 w-64 rounded-2xl bg-white border-2 border-pb-line shadow-elevated p-1.5"
        >
          <button
            type="button"
            role="menuitem"
            className={item}
            disabled={!solution}
            onClick={() => setRevealed((r) => !r)}
          >
            {t('adminReveal')}
          </button>
          {revealed && solution && (
            <p
              role="status"
              className="mx-1 mb-1 rounded-lg bg-pb-sand px-3 py-2 text-sm font-extrabold text-pb-dark break-words"
            >
              {solution}
            </p>
          )}
          <button
            type="button"
            role="menuitem"
            className={item}
            disabled={!canPass}
            onClick={() => {
              setOpen(false)
              onPass()
            }}
          >
            {t('adminPass')}
          </button>
          <button
            type="button"
            role="menuitem"
            className={item}
            onClick={() => {
              setOpen(false)
              onFinish()
            }}
          >
            {t('adminFinish')}
          </button>
        </div>
      )}
    </div>
  )
}
