import { useEffect, useRef } from 'react'
import type { TypeView } from '../../course/exercises'
import { languageName, type StringKey } from '../../course/strings'
import { SpeakButton } from './SpeakButton'

interface TypeExerciseProps {
  view: TypeView
  value: string
  answered: boolean
  uiLang: string
  onChange: (value: string) => void
  onSubmit: () => void
  t: (key: StringKey, vars?: Record<string, string>) => string
}

export function TypeExercise({
  view,
  value,
  answered,
  uiLang,
  onChange,
  onSubmit,
  t,
}: TypeExerciseProps) {
  const input = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    input.current?.focus()
  }, [view.id])

  return (
    <div className="flex flex-col gap-6 w-full">
      {view.listen && !view.prompt && (
        <div className="flex items-end justify-center gap-4 py-2">
          <SpeakButton speakable={view.listen} label={t('listen')} size="lg" />
          <SpeakButton speakable={view.listen} label={t('listenSlow')} size="lg" slow />
        </div>
      )}
      {view.prompt && (
        <div className="flex items-center gap-3">
          {view.listen && <SpeakButton speakable={view.listen} label={t('listen')} />}
          <p
            lang={view.prompt.lang}
            className="text-2xl sm:text-3xl font-black text-pb-dark leading-snug"
          >
            {view.prompt.text}
          </p>
        </div>
      )}
      <textarea
        ref={input}
        lang={view.answerLang}
        value={value}
        disabled={answered}
        rows={3}
        autoCapitalize="sentences"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder={t('typeIn', { lang: languageName(uiLang, view.answerLang) })}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            onSubmit()
          }
        }}
        className="w-full resize-none rounded-2xl bg-white ring-2 ring-black/8 focus:ring-sky-400 outline-none p-4 text-lg font-bold text-pb-dark placeholder:text-pb-text-light/60 disabled:bg-white/70"
      />
    </div>
  )
}
