/** Characters that are awkward to type on a foreign keyboard, per answer language. */
const SPECIAL: Record<string, string[]> = {
  es: ['á', 'é', 'í', 'ó', 'ú', 'ñ', 'ü', '¿', '¡'],
  pl: ['ą', 'ć', 'ę', 'ł', 'ń', 'ó', 'ś', 'ź', 'ż'],
}

export function TypeExerciseHint({
  lang,
  onInsert,
}: {
  lang: string
  onInsert: (c: string) => void
}) {
  const chars = SPECIAL[lang]
  if (!chars) return null
  return (
    <div className="flex flex-wrap gap-2">
      {chars.map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => onInsert(c)}
          className="w-10 h-10 rounded-xl bg-white ring-2 ring-black/8 font-extrabold text-pb-dark cursor-pointer active:translate-y-0.5"
        >
          {c}
        </button>
      ))}
    </div>
  )
}
