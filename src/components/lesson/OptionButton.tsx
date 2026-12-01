import { cn } from '../../utils/cn'

export type OptionState = 'idle' | 'selected' | 'correct' | 'wrong' | 'dimmed'

interface OptionButtonProps {
  label: string
  hotkey?: number
  state: OptionState
  disabled?: boolean
  lang?: string
  onClick: () => void
}

const styles: Record<OptionState, string> = {
  idle: 'bg-white ring-black/8 shadow-[0_3px_0_0_rgba(0,0,0,0.08)] hover:bg-slate-50',
  selected: 'bg-sky-50 ring-sky-400 text-sky-800 shadow-[0_3px_0_0_#74c0fc]',
  correct: 'bg-emerald-50 ring-pb-success text-emerald-800 shadow-[0_3px_0_0_#10b981]',
  wrong: 'bg-red-50 ring-pb-error text-red-700 shadow-[0_3px_0_0_#ef4444]',
  dimmed: 'bg-white/60 ring-black/5 text-pb-text-light',
}

export function OptionButton({ label, hotkey, state, disabled, lang, onClick }: OptionButtonProps) {
  return (
    <button
      type="button"
      lang={lang}
      disabled={disabled}
      onClick={(e) => {
        // Release focus so Enter means "check" (the lesson's shortcut), not "press this button again".
        e.currentTarget.blur()
        onClick()
      }}
      aria-pressed={state === 'selected'}
      className={cn(
        'w-full min-h-14 flex items-center gap-3 rounded-2xl px-4 py-3 text-left ring-2 font-extrabold text-lg text-pb-dark transition-all cursor-pointer',
        'active:translate-y-0.5 active:shadow-none disabled:cursor-default',
        styles[state],
      )}
    >
      {hotkey !== undefined && (
        <span className="hidden sm:inline-flex w-7 h-7 shrink-0 items-center justify-center rounded-lg ring-1 ring-current/20 text-xs font-black opacity-60">
          {hotkey}
        </span>
      )}
      <span className="min-w-0 break-words">{label}</span>
    </button>
  )
}
