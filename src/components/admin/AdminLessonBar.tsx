import { useState } from 'react'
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

/** Owner-only test shortcuts inside a lesson; only rendered for users the server knows as admins. */
export function AdminLessonBar({ t, solution, canPass, onPass, onFinish }: AdminLessonBarProps) {
  const [revealed, setRevealed] = useState(false)
  const btn =
    'min-w-0 rounded-lg border border-black/15 bg-white px-2 py-2.5 text-xs font-bold leading-tight text-pb-dark cursor-pointer hover:bg-black/5 disabled:opacity-40 disabled:cursor-default'
  return (
    <div
      role="group"
      aria-label={t('adminBadge')}
      className="shrink-0 border-t-2 border-dashed border-pb-amber/60 bg-pb-amber/10 px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
    >
      <div className="max-w-3xl lg:max-w-4xl mx-auto flex flex-col gap-2">
        {revealed && solution && (
          <p
            role="status"
            className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-extrabold text-pb-dark border-2 border-pb-line"
          >
            <span className="rounded-md bg-pb-dark px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wide text-white">
              {t('adminBadge')}
            </span>
            <span className="min-w-0 break-words">{solution}</span>
          </p>
        )}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            className={btn}
            disabled={!solution}
            onClick={() => setRevealed((r) => !r)}
          >
            {t('adminReveal')}
          </button>
          <button type="button" className={btn} disabled={!canPass} onClick={onPass}>
            {t('adminPass')}
          </button>
          <button type="button" className={btn} onClick={onFinish}>
            {t('adminFinish')}
          </button>
        </div>
      </div>
    </div>
  )
}
