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
    'rounded-lg border border-black/15 bg-white px-2.5 py-1 text-xs font-bold text-pb-dark cursor-pointer hover:bg-black/5 disabled:opacity-40 disabled:cursor-default'
  return (
    <div
      role="group"
      aria-label={t('adminBadge')}
      className="shrink-0 flex flex-wrap items-center gap-2 border-t-2 border-dashed border-pb-amber/60 bg-pb-amber/10 px-4 py-2"
    >
      <span className="rounded-md bg-pb-dark px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wide text-white">
        {t('adminBadge')}
      </span>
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
      {revealed && solution && (
        <span className="basis-full text-sm font-bold text-pb-dark">{solution}</span>
      )}
    </div>
  )
}
