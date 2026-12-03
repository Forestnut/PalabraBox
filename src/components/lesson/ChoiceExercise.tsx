import { useEffect } from 'react'
import type { ChoiceView } from '../../course/exercises'
import type { StringKey } from '../../course/strings'
import { OptionButton, type OptionState } from './OptionButton'
import { SpeakButton } from './SpeakButton'
import { PromptBubble } from './PromptBubble'
import type { MascotMood } from '../ui/Mascot'

interface ChoiceExerciseProps {
  view: ChoiceView
  selectedId: string | null
  answered: boolean
  mood: MascotMood
  onSelect: (id: string) => void
  t: (key: StringKey) => string
}

export function ChoiceExercise({
  view,
  selectedId,
  answered,
  mood,
  onSelect,
  t,
}: ChoiceExerciseProps) {
  useEffect(() => {
    if (answered) return
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      const ids = view.options.map((o) => o.id)
      const n = Number(e.key)
      if (n >= 1 && n <= ids.length) {
        onSelect(ids[n - 1])
      } else if (['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].includes(e.key)) {
        e.preventDefault()
        const forward = e.key === 'ArrowDown' || e.key === 'ArrowRight'
        const at = selectedId ? ids.indexOf(selectedId) : -1
        const next =
          at === -1
            ? forward
              ? 0
              : ids.length - 1
            : (at + (forward ? 1 : -1) + ids.length) % ids.length
        onSelect(ids[next])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [answered, onSelect, selectedId, view.options])

  const stateOf = (id: string): OptionState => {
    if (!answered) return id === selectedId ? 'selected' : 'idle'
    if (id === view.answerId) return 'correct'
    if (id === selectedId) return 'wrong'
    return 'dimmed'
  }

  return (
    <div className="flex flex-col gap-6 w-full">
      {view.listen && !view.prompt && (
        <PromptBubble mood={mood}>
          <div className="flex items-end justify-center gap-4">
            <SpeakButton speakable={view.listen} label={t('listen')} size="lg" />
            <SpeakButton speakable={view.listen} label={t('listenSlow')} size="lg" slow />
          </div>
        </PromptBubble>
      )}

      {view.prompt && (
        <PromptBubble mood={mood}>
          <div className="flex items-center gap-3">
            {view.listen && <SpeakButton speakable={view.listen} label={t('listen')} />}
            <p lang={view.prompt.lang} className="text-3xl sm:text-4xl font-black text-pb-dark">
              {view.prompt.text}
            </p>
          </div>
        </PromptBubble>
      )}

      {view.blank && (
        <PromptBubble mood={mood}>
          <p className="text-2xl sm:text-3xl font-black text-pb-dark leading-snug">
            {view.blank.before}
            <span className="inline-block min-w-20 mx-1 border-b-4 border-pb-amber text-center text-pb-amber-ink">
              {answered
                ? view.options.find((o) => o.id === view.answerId)?.text
                : (view.options.find((o) => o.id === selectedId)?.text ?? '\u00a0')}
            </span>
            {view.blank.after}
          </p>
          {view.hint && (
            <p className="mt-2 text-base text-pb-text-light font-semibold">{view.hint}</p>
          )}
        </PromptBubble>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {view.options.map((o, i) => (
          <OptionButton
            key={o.id}
            label={o.text}
            lang={o.lang}
            hotkey={i + 1}
            state={stateOf(o.id)}
            disabled={answered}
            onClick={() => onSelect(o.id)}
          />
        ))}
      </div>
    </div>
  )
}
