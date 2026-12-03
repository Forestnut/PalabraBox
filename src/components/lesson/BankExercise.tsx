import { useEffect, useRef, useState } from 'react'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { insertAt, resolveTyped } from '../../course/bankInput'
import type { BankView } from '../../course/exercises'
import type { StringKey } from '../../course/strings'
import { cn } from '../../utils/cn'
import { PromptBubble } from './PromptBubble'
import type { MascotMood } from '../ui/Mascot'

interface BankExerciseProps {
  view: BankView
  picked: string[]
  answered: boolean
  mood: MascotMood
  onChange: (picked: string[]) => void
  t: (key: StringKey) => string
}

const ANSWER_ZONE = 'answer-zone'
const POOL_ZONE = 'pool-zone'

const tileClass =
  'px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-white ring-2 ring-black/8 shadow-[0_3px_0_0_rgba(0,0,0,0.08)] font-extrabold text-lg sm:text-xl text-pb-dark select-none touch-none'

function TileFace({ text, lifted }: { text: string; lifted?: boolean }) {
  return (
    <span className={cn(tileClass, 'inline-block cursor-grab', lifted && 'scale-105 shadow-xl')}>
      {text}
    </span>
  )
}

function PoolTile({
  id,
  text,
  disabled,
  onPick,
}: {
  id: string
  text: string
  disabled: boolean
  onPick: () => void
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id, disabled })
  return (
    <button
      ref={setNodeRef}
      type="button"
      disabled={disabled}
      onClick={(e) => {
        e.currentTarget.blur()
        onPick()
      }}
      {...attributes}
      {...listeners}
      className={cn('rounded-xl cursor-pointer active:translate-y-0.5', isDragging && 'opacity-30')}
    >
      <TileFace text={text} />
    </button>
  )
}

function AnswerTile({
  id,
  text,
  disabled,
  onRemove,
}: {
  id: string
  text: string
  disabled: boolean
  onRemove: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled,
  })
  return (
    <button
      ref={setNodeRef}
      type="button"
      disabled={disabled}
      onClick={(e) => {
        e.currentTarget.blur()
        onRemove()
      }}
      {...attributes}
      {...listeners}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('rounded-xl cursor-pointer', isDragging && 'opacity-30')}
    >
      <TileFace text={text} />
    </button>
  )
}

/** Sentence building: tap, drag (also to reorder) or just type the words, like Duolingo. */
export function BankExercise({ view, picked, answered, mood, onChange, t }: BankExerciseProps) {
  const byId = new Map(view.tiles.map((tl) => [tl.id, tl]))
  const [activeId, setActiveId] = useState<string | null>(null)
  const [typed, setTyped] = useState('')
  const pickedRef = useRef(picked)
  useEffect(() => {
    pickedRef.current = picked
  }, [picked])

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const { setNodeRef: answerRef, isOver: overAnswer } = useDroppable({ id: ANSWER_ZONE })
  const { setNodeRef: poolRef } = useDroppable({ id: POOL_ZONE })

  // Typing: letters build a word, space/enter places it, backspace takes the last word back.
  useEffect(() => {
    if (answered) return
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      const place = (commit: boolean, word: string) => {
        const id = resolveTyped(word, view.tiles, pickedRef.current, commit)
        if (!id) return false
        onChange(insertAt(pickedRef.current, id))
        setTyped('')
        return true
      }
      if (e.key === 'Backspace') {
        if (typed) setTyped(typed.slice(0, -1))
        else if (pickedRef.current.length) onChange(pickedRef.current.slice(0, -1))
        else return
        e.preventDefault()
      } else if (e.key === 'Escape' && typed) {
        setTyped('')
      } else if ((e.key === ' ' || e.key === 'Enter') && typed) {
        if (place(true, typed) || e.key === ' ') e.preventDefault()
        if (e.key === 'Enter') e.preventDefault()
        setTyped('')
      } else if (e.key.length === 1 && /[\p{L}\p{N}'’-]/u.test(e.key)) {
        const next = typed + e.key
        e.preventDefault()
        if (!place(false, next)) setTyped(next)
      }
    }
    // Capture phase: typed words must be placed before the lesson's Enter-to-check handler sees the key.
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [answered, typed, view.tiles, onChange])

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id))
  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null)
    const id = String(e.active.id)
    const over = e.over ? String(e.over.id) : null
    const inAnswer = picked.includes(id)
    if (inAnswer) {
      if (over && picked.includes(over) && over !== id) {
        onChange(arrayMove(picked, picked.indexOf(id), picked.indexOf(over)))
      } else if (!over || over === POOL_ZONE) {
        onChange(picked.filter((p) => p !== id))
      }
    } else if (over && picked.includes(over)) {
      onChange(insertAt(picked, id, picked.indexOf(over)))
    } else if (over === ANSWER_ZONE) {
      onChange(insertAt(picked, id))
    }
  }

  return (
    <div className="flex flex-col gap-6 w-full">
      <PromptBubble mood={mood}>
        <p
          lang={view.prompt.lang}
          className="text-2xl sm:text-3xl font-black text-pb-dark leading-snug"
        >
          {view.prompt.text}
        </p>
      </PromptBubble>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragCancel={() => setActiveId(null)}
      >
        <div
          ref={answerRef}
          aria-label={t('tapTiles')}
          className={cn(
            'min-h-28 flex flex-wrap content-start gap-2 border-y-2 border-dashed py-4 transition-colors',
            overAnswer ? 'border-pb-amber bg-pb-amber/5' : 'border-black/10',
          )}
        >
          <SortableContext items={picked} strategy={rectSortingStrategy}>
            {picked.map((id) => (
              <AnswerTile
                key={id}
                id={id}
                text={byId.get(id)?.text ?? ''}
                disabled={answered}
                onRemove={() => onChange(picked.filter((p) => p !== id))}
              />
            ))}
          </SortableContext>
          {picked.length === 0 && !typed && (
            <p className="m-auto text-sm font-bold text-pb-text-light/70">{t('bankHint')}</p>
          )}
          {typed && (
            <span className="px-3 py-2 rounded-xl border-2 border-dashed border-pb-amber text-pb-amber-ink font-extrabold text-lg">
              {typed}
              <span className="animate-pulse">|</span>
            </span>
          )}
        </div>

        <div ref={poolRef} className="flex flex-wrap justify-center gap-2 min-h-16">
          {view.tiles.map((tl) =>
            picked.includes(tl.id) ? (
              <span key={tl.id} aria-hidden className="inline-flex rounded-xl bg-black/5">
                <span className="invisible">
                  <TileFace text={tl.text} />
                </span>
              </span>
            ) : (
              <PoolTile
                key={tl.id}
                id={tl.id}
                text={tl.text}
                disabled={answered}
                onPick={() => onChange(insertAt(picked, tl.id))}
              />
            ),
          )}
        </div>

        <DragOverlay dropAnimation={{ duration: 160 }}>
          {activeId ? <TileFace text={byId.get(activeId)?.text ?? ''} lifted /> : null}
        </DragOverlay>
      </DndContext>
    </div>
  )
}
