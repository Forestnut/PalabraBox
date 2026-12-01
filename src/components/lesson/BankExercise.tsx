import { motion } from 'motion/react'
import type { BankView } from '../../course/exercises'
import type { StringKey } from '../../course/strings'

interface BankExerciseProps {
  view: BankView
  picked: string[]
  answered: boolean
  onChange: (picked: string[]) => void
  t: (key: StringKey) => string
}

const tile =
  'px-3.5 py-2 rounded-xl bg-white ring-2 ring-black/8 shadow-[0_3px_0_0_rgba(0,0,0,0.08)] font-extrabold text-lg text-pb-dark cursor-pointer active:translate-y-0.5 active:shadow-none disabled:cursor-default'

export function BankExercise({ view, picked, answered, onChange, t }: BankExerciseProps) {
  const byId = new Map(view.tiles.map((tl) => [tl.id, tl]))
  return (
    <div className="flex flex-col gap-6 w-full">
      <p
        lang={view.prompt.lang}
        className="text-2xl sm:text-3xl font-black text-pb-dark leading-snug"
      >
        {view.prompt.text}
      </p>

      <div
        className="min-h-28 flex flex-wrap content-start gap-2 border-y-2 border-dashed border-black/10 py-4"
        aria-label={t('tapTiles')}
      >
        {picked.map((id) => (
          <motion.button
            layoutId={id}
            key={id}
            type="button"
            disabled={answered}
            onClick={() => onChange(picked.filter((p) => p !== id))}
            className={tile}
          >
            {byId.get(id)?.text}
          </motion.button>
        ))}
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        {view.tiles.map((tl) =>
          picked.includes(tl.id) ? (
            <span
              key={tl.id}
              className="px-3.5 py-2 rounded-xl bg-black/5 text-transparent font-extrabold text-lg select-none"
              aria-hidden
            >
              {tl.text}
            </span>
          ) : (
            <motion.button
              layoutId={tl.id}
              key={tl.id}
              type="button"
              disabled={answered}
              onClick={() => onChange([...picked, tl.id])}
              className={tile}
            >
              {tl.text}
            </motion.button>
          ),
        )}
      </div>
    </div>
  )
}
