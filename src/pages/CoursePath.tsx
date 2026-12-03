import { useEffect, useMemo, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faArrowLeft,
  faBookOpen,
  faCheck,
  faFire,
  faLock,
  faPlay,
} from '@fortawesome/free-solid-svg-icons'
import {
  DEFAULT_COURSE_SLUG,
  DEFAULT_UI_LANG,
  fetchCourseTree,
  prefetchLesson,
} from '../course/api'
import { lessonStatuses, type LessonStatus } from '../course/pathStatus'
import { stringsFor, type StringKey } from '../course/strings'
import type { CourseLessonRef, CourseTree, CourseUnit } from '../course/types'
import { unitIcon } from '../course/unitIcons'
import {
  adminCompleteUnit,
  adminResetMyProgress,
  adminUndoLesson,
  adminUndoUnit,
} from '../admin/adminApi'
import { useIsAdmin } from '../admin/useIsAdmin'
import { supabase } from '../lib/supabase'
import { Button } from '../components/ui/Button'
import { Mascot } from '../components/ui/Mascot'
import { useCourseProgressStore } from '../store/courseProgressStore'
import { useProgressStore } from '../store/progressStore'
import { cn } from '../utils/cn'

type Load =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; tree: CourseTree }

/** Unit colour themes, cycled. */
const THEMES = [
  {
    band: 'from-pb-amber to-[#ffc36b]',
    node: 'bg-pb-amber shadow-[0_6px_0_0_#c97a1a]',
    ring: 'ring-amber-200',
    stroke: 'stroke-pb-amber',
  },
  {
    band: 'from-pb-emerald to-[#2fa37a]',
    node: 'bg-pb-emerald shadow-[0_6px_0_0_#035c3a]',
    ring: 'ring-emerald-200',
    stroke: 'stroke-pb-emerald',
  },
  {
    band: 'from-[#1c7ed6] to-[#4dabf7]',
    node: 'bg-[#1c7ed6] shadow-[0_6px_0_0_#1864ab]',
    ring: 'ring-sky-200',
    stroke: 'stroke-[#1c7ed6]',
  },
  {
    band: 'from-[#c2255c] to-[#f06595]',
    node: 'bg-[#d6336c] shadow-[0_6px_0_0_#a61e4d]',
    ring: 'ring-pink-200',
    stroke: 'stroke-[#d6336c]',
  },
]

/** Horizontal zigzag of the path, in rem (1rem = 16px; the connector SVG relies on that). */
const OFFSETS = [0, 3.5, 5, 3.5, 0, -3.5, -5, -3.5]
const ROW = 132 // px per lesson row
const NODE_CENTER = 36 // px from the top of a row to the centre of its node

export default function CoursePath() {
  const navigate = useNavigate()
  const t = useMemo(() => stringsFor(DEFAULT_UI_LANG), [])
  const [load, setLoad] = useState<Load>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const progress = useCourseProgressStore((s) => s.lessons)
  const streakDays = useProgressStore((s) => s.streakDays)
  const isAdmin = useIsAdmin()
  const recordLesson = useCourseProgressStore((s) => s.recordLesson)
  const replaceLessons = useCourseProgressStore((s) => s.replaceLessons)
  const [adminNote, setAdminNote] = useState<string | null>(null)

  const db = supabase as unknown as SupabaseClient
  const completeUnit = async (unit: CourseUnit) => {
    const n = await adminCompleteUnit(db, unit.id)
    if (n === null) return setAdminNote(t('adminFailed'))
    for (const l of unit.lessons) recordLesson(l.id, 1)
    setAdminNote(t('adminUnitDone', { n }))
  }
  const dropLocal = (ids: string[]) => {
    const rest = { ...useCourseProgressStore.getState().lessons }
    for (const id of ids) delete rest[id]
    replaceLessons(rest)
  }
  const undoLesson = async (lesson: CourseLessonRef) => {
    if (!(await adminUndoLesson(db, lesson.id))) return setAdminNote(t('adminFailed'))
    dropLocal([lesson.id])
    setAdminNote(null)
  }
  const undoUnit = async (unit: CourseUnit) => {
    const n = await adminUndoUnit(db, unit.id)
    if (n === null) return setAdminNote(t('adminFailed'))
    dropLocal(unit.lessons.map((l) => l.id))
    setAdminNote(t('adminUnitUndone', { n }))
  }
  const resetProgress = async () => {
    if (!window.confirm(t('adminConfirmReset'))) return
    if (await adminResetMyProgress(db)) {
      replaceLessons({})
      setAdminNote(null)
    } else setAdminNote(t('adminFailed'))
  }

  useEffect(() => {
    let alive = true
    fetchCourseTree(DEFAULT_COURSE_SLUG, DEFAULT_UI_LANG)
      .then((tree) => {
        if (alive) setLoad({ status: 'ready', tree })
      })
      .catch((e: unknown) => {
        if (alive) setLoad({ status: 'error', message: e instanceof Error ? e.message : String(e) })
      })
    return () => {
      alive = false
    }
  }, [attempt])

  const tree = load.status === 'ready' ? load.tree : null
  const statuses = useMemo(() => {
    if (!tree) return {}
    const done = Object.fromEntries(Object.keys(progress).map((id) => [id, true]))
    return lessonStatuses(tree.units, done)
  }, [tree, progress])

  const allLessons = tree?.units.flatMap((u) => u.lessons) ?? []
  const current = allLessons.find((l) => statuses[l.id] === 'current') ?? null
  const doneCount = allLessons.filter((l) => statuses[l.id] === 'done').length
  const currentUnit = tree?.units.find((u) => u.lessons.some((l) => l.id === current?.id)) ?? null

  useEffect(() => {
    if (current) prefetchLesson(current.id, DEFAULT_UI_LANG)
  }, [current])

  const open = (lesson: CourseLessonRef) => navigate(`/lesson/${lesson.id}`)

  return (
    <div className="h-dvh w-full overflow-y-auto bg-pb-bg scroll-smooth">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-20">
        <header className="flex items-center gap-3 py-3">
          <button
            type="button"
            onClick={() => navigate('/menu')}
            aria-label={t('back')}
            className="w-10 h-10 rounded-full flex items-center justify-center text-pb-text-light hover:bg-black/5 cursor-pointer"
          >
            <FontAwesomeIcon icon={faArrowLeft} />
          </button>
          {tree && (
            <h1 className="text-lg sm:text-2xl font-black text-pb-dark leading-tight">
              {tree.title}
            </h1>
          )}
          {tree && (
            <span className="ml-auto lg:hidden inline-flex items-center gap-1.5 rounded-full bg-amber-50 ring-1 ring-amber-200 px-3 py-1 text-sm font-black text-pb-dark">
              <FontAwesomeIcon icon={faFire} className="text-pb-amber" />
              {streakDays}
            </span>
          )}
          {tree?.status === 'beta' && (
            <span className="shrink-0 rounded-full bg-pb-amber/15 text-[#b86e0f] text-xs font-black uppercase tracking-widest px-2.5 py-1">
              {t('courseBeta')}
            </span>
          )}
        </header>

        {load.status === 'loading' && (
          <div className="flex flex-col items-center gap-4 py-24">
            <Mascot mood="idle" size="lg" />
            <p className="text-sm font-bold text-pb-text-light animate-pulse">{t('loading')}</p>
          </div>
        )}

        {load.status === 'error' && (
          <div className="flex flex-col items-center gap-4 py-24 text-center">
            <Mascot mood="sad" size="lg" />
            <p className="font-black text-pb-dark text-lg">{t('loadError')}</p>
            <p className="text-sm text-pb-text-light max-w-sm">{load.message}</p>
            <Button
              onClick={() => {
                setLoad({ status: 'loading' })
                setAttempt((a) => a + 1)
              }}
            >
              {t('retry')}
            </Button>
          </div>
        )}

        {tree && (
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[240px_minmax(0,1fr)_340px] lg:gap-8 xl:gap-12 lg:items-start">
            <nav
              aria-label={t('unitsNav')}
              className="hidden xl:block sticky top-6 order-1 rounded-3xl bg-white p-3 shadow-glass ring-1 ring-black/5"
            >
              <p className="px-3 pt-2 pb-1 text-xs font-black uppercase tracking-widest text-pb-text-light">
                {t('unitsNav')}
              </p>
              <ul className="flex flex-col gap-1">
                {tree.units.map((unit, i) => {
                  const done = unit.lessons.filter((l) => statuses[l.id] === 'done').length
                  const active = unit.id === currentUnit?.id
                  return (
                    <li key={unit.id}>
                      <a
                        href={`#unit-${unit.id}`}
                        className={cn(
                          'flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors',
                          active ? 'bg-pb-amber/12 ring-1 ring-pb-amber/30' : 'hover:bg-black/4',
                        )}
                      >
                        <span
                          className={cn(
                            'w-9 h-9 shrink-0 rounded-xl flex items-center justify-center text-white text-sm bg-linear-to-br',
                            THEMES[i % THEMES.length].band,
                          )}
                        >
                          <FontAwesomeIcon icon={unitIcon(unit.icon_key)} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-extrabold text-pb-dark leading-tight truncate">
                            {unit.title}
                          </span>
                          <span className="block text-xs font-bold text-pb-text-light">
                            {done}/{unit.lessons.length}
                          </span>
                        </span>
                        {done === unit.lessons.length && (
                          <FontAwesomeIcon icon={faCheck} className="text-pb-success" />
                        )}
                      </a>
                    </li>
                  )
                })}
              </ul>
            </nav>

            <aside className="lg:order-3 lg:sticky lg:top-6 mb-6 lg:mb-0 flex flex-col gap-4">
              <div className="hidden lg:flex rounded-3xl bg-white p-5 shadow-glass ring-1 ring-black/5 flex-col items-center gap-4 text-center">
                <Mascot
                  mood={doneCount === 0 ? 'happy' : 'celebrate'}
                  size="md"
                  className="shrink-0"
                />
                <div className="flex-1 w-full min-w-0">
                  {tree.description && (
                    <p className="text-sm text-pb-text-light font-semibold">{tree.description}</p>
                  )}
                  <div className="mt-3 h-3 rounded-full bg-black/6 overflow-hidden">
                    <motion.div
                      className="h-full rounded-full bg-linear-to-r from-pb-emerald to-pb-success"
                      initial={{ width: 0 }}
                      animate={{
                        width: `${allLessons.length ? (doneCount / allLessons.length) * 100 : 0}%`,
                      }}
                    />
                  </div>
                  <p className="mt-1.5 text-xs font-black text-pb-text-light uppercase tracking-widest">
                    {t('lessonsDone', { done: doneCount, total: allLessons.length })}
                  </p>
                </div>
              </div>

              <div className="hidden lg:grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-amber-50 ring-1 ring-amber-200 p-3 text-center">
                  <FontAwesomeIcon icon={faFire} className="text-pb-amber text-xl" />
                  <p className="text-2xl font-black text-pb-dark leading-none mt-1">{streakDays}</p>
                  <p className="text-xs font-black uppercase tracking-widest text-pb-text-light mt-1">
                    {t('streak')}
                  </p>
                </div>
                <div className="rounded-2xl bg-emerald-50 ring-1 ring-emerald-200 p-3 text-center">
                  <FontAwesomeIcon icon={faBookOpen} className="text-pb-emerald text-xl" />
                  <p className="text-2xl font-black text-pb-dark leading-none mt-1">{doneCount}</p>
                  <p className="text-xs font-black uppercase tracking-widest text-pb-text-light mt-1">
                    {t('lessonsLabel')}
                  </p>
                </div>
              </div>

              {current && (
                <div className="rounded-3xl bg-white p-5 shadow-glass ring-1 ring-black/5">
                  <p className="text-xs font-black uppercase tracking-widest text-pb-text-light">
                    {t('upNext')}
                  </p>
                  <p className="mt-0.5 text-lg font-extrabold text-pb-dark leading-snug">
                    {current.title}
                  </p>
                  {currentUnit && (
                    <p className="text-sm font-semibold text-pb-text-light">{currentUnit.title}</p>
                  )}
                  <Button className="mt-3 w-full" onClick={() => open(current)}>
                    <FontAwesomeIcon icon={faPlay} />
                    {t('start')}
                  </Button>
                </div>
              )}
            </aside>

            <div className="lg:order-2 flex flex-col gap-12">
              {tree.units.map((unit, i) => (
                <UnitSection
                  key={unit.id}
                  unit={unit}
                  index={i}
                  statuses={statuses}
                  onOpen={open}
                  onCompleteUnit={isAdmin ? () => void completeUnit(unit) : null}
                  onUndoUnit={isAdmin ? () => void undoUnit(unit) : null}
                  onUndoLesson={isAdmin ? (l) => void undoLesson(l) : null}
                  unlockAll={isAdmin}
                  t={t}
                />
              ))}
              {isAdmin && (
                <div className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-dashed border-pb-amber/60 bg-pb-amber/10 p-4">
                  <span className="rounded-md bg-pb-dark px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wide text-white">
                    {t('adminBadge')}
                  </span>
                  <Button variant="ghost" onClick={() => void resetProgress()}>
                    {t('adminResetProgress')}
                  </Button>
                  {adminNote && (
                    <span role="status" className="text-sm font-bold text-pb-dark">
                      {adminNote}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

interface UnitSectionProps {
  unit: CourseUnit
  index: number
  statuses: Record<string, LessonStatus>
  onOpen: (lesson: CourseLessonRef) => void
  /** Owner test tool: completes every lesson of the unit; null for everyone else. */
  onCompleteUnit: (() => void) | null
  onUndoUnit: (() => void) | null
  /** Owner test tool: takes one completed lesson back. */
  onUndoLesson: ((lesson: CourseLessonRef) => void) | null
  /** Owner test tool: locked lessons can be opened. */
  unlockAll: boolean
  t: (key: StringKey, vars?: Record<string, string | number>) => string
}

function UnitSection({
  unit,
  index,
  statuses,
  onOpen,
  onCompleteUnit,
  onUndoUnit,
  onUndoLesson,
  unlockAll,
  t,
}: UnitSectionProps) {
  const theme = THEMES[index % THEMES.length]
  const points = unit.lessons.map((_, j) => ({
    x: 200 + OFFSETS[j % OFFSETS.length] * 16,
    y: j * ROW + NODE_CENTER,
  }))
  return (
    <section
      id={`unit-${unit.id}`}
      aria-labelledby={`unit-title-${unit.id}`}
      className="scroll-mt-4"
    >
      <div
        className={cn(
          'rounded-3xl bg-linear-to-br text-white p-5 sm:p-6 flex items-center gap-4 shadow-glass',
          theme.band,
        )}
      >
        <div className="min-w-0 flex-1">
          <p className="text-xs font-black uppercase tracking-widest text-white/80">
            {t('unit', { n: index + 1 })}
            {unit.cefr ? ` · ${unit.cefr}` : ''}
          </p>
          <h2 id={`unit-title-${unit.id}`} className="text-xl sm:text-2xl font-black leading-tight">
            {unit.title}
          </h2>
          {unit.description && (
            <p className="mt-1 text-sm sm:text-base font-semibold text-white/90">
              {unit.description}
            </p>
          )}
          {onCompleteUnit && (
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onCompleteUnit}
                className="rounded-lg bg-white/90 px-3 py-1.5 text-xs font-black text-pb-dark cursor-pointer hover:bg-white"
              >
                {t('adminBadge')} · {t('adminCompleteUnit')}
              </button>
              {onUndoUnit && (
                <button
                  type="button"
                  onClick={onUndoUnit}
                  className="rounded-lg bg-black/25 px-3 py-1.5 text-xs font-black text-white cursor-pointer hover:bg-black/35"
                >
                  {t('adminUndoUnit')}
                </button>
              )}
            </div>
          )}
        </div>
        <div className="shrink-0 w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/20 flex items-center justify-center text-2xl sm:text-3xl">
          <FontAwesomeIcon icon={unitIcon(unit.icon_key)} />
        </div>
      </div>

      <div
        className="relative mt-6 mx-auto"
        style={{ width: 400, maxWidth: '100%', height: unit.lessons.length * ROW }}
      >
        <svg
          aria-hidden
          width={400}
          height={unit.lessons.length * ROW}
          className="absolute left-1/2 top-0 -translate-x-1/2 pointer-events-none"
        >
          {points.slice(0, -1).map((a, j) => {
            const b = points[j + 1]
            const mid = (a.y + b.y) / 2
            const done = statuses[unit.lessons[j].id] === 'done'
            return (
              <path
                key={j}
                d={`M ${a.x} ${a.y} C ${a.x} ${mid}, ${b.x} ${mid}, ${b.x} ${b.y}`}
                fill="none"
                strokeWidth={done ? 8 : 6}
                strokeLinecap="round"
                strokeDasharray={done ? undefined : '2 14'}
                className={done ? theme.stroke : 'stroke-slate-300'}
              />
            )
          })}
        </svg>
        <ol>
          {unit.lessons.map((lesson, j) => {
            const offset = OFFSETS[j % OFFSETS.length]
            const status = statuses[lesson.id] ?? 'locked'
            return (
              <li
                key={lesson.id}
                className="absolute left-1/2 w-40 -ml-20 flex flex-col items-center"
                style={{ top: j * ROW, transform: `translateX(${offset}rem)` }}
              >
                <LessonNode
                  lesson={lesson}
                  status={status}
                  unlocked={unlockAll}
                  onUndo={onUndoLesson && status === 'done' ? () => onUndoLesson(lesson) : null}
                  nodeClass={theme.node}
                  ringClass={theme.ring}
                  bubbleLeft={offset > 0}
                  onOpen={() => onOpen(lesson)}
                  t={t}
                />
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}

interface LessonNodeProps {
  lesson: CourseLessonRef
  status: LessonStatus
  unlocked: boolean
  onUndo: (() => void) | null
  nodeClass: string
  ringClass: string
  bubbleLeft: boolean
  onOpen: () => void
  t: (key: StringKey) => string
}

function LessonNode({
  lesson,
  status,
  unlocked,
  onUndo,
  nodeClass,
  ringClass,
  bubbleLeft,
  onOpen,
  t,
}: LessonNodeProps) {
  const locked = status === 'locked' && !unlocked
  return (
    <>
      <div className="relative">
        {status === 'current' && (
          <div
            className={cn(
              'hidden sm:flex absolute top-1/2 -translate-y-1/2 items-center gap-2 pointer-events-none',
              bubbleLeft ? 'right-full mr-5 flex-row-reverse' : 'left-full ml-5',
            )}
          >
            <Mascot mood="happy" size="sm" />
            <span className="whitespace-nowrap rounded-2xl bg-white px-3 py-2 text-sm font-black text-pb-dark shadow-glass ring-1 ring-black/5">
              {t('letsGo')}
            </span>
          </div>
        )}
        <motion.button
          type="button"
          disabled={locked}
          onClick={onOpen}
          whileTap={locked ? undefined : { y: 4 }}
          whileHover={locked ? undefined : { scale: 1.06 }}
          aria-label={`${lesson.title ?? ''} — ${locked ? t('locked') : status === 'done' ? t('review') : t('start')}`}
          className={cn(
            'relative w-18 h-18 rounded-full flex items-center justify-center text-2xl text-white cursor-pointer',
            locked
              ? 'bg-slate-200 text-slate-400 shadow-[0_6px_0_0_#cbd5e1] cursor-not-allowed'
              : nodeClass,
            status === 'current' && cn('ring-8', ringClass),
          )}
        >
          {status === 'current' && (
            <motion.span
              className={cn('absolute -inset-2 rounded-full ring-4', ringClass)}
              animate={{ scale: [1, 1.12, 1], opacity: [0.8, 0, 0.8] }}
              transition={{ duration: 2, repeat: Infinity }}
            />
          )}
          <FontAwesomeIcon icon={locked ? faLock : status === 'done' ? faCheck : faPlay} />
        </motion.button>
      </div>
      <span
        className={cn(
          'mt-2 text-center text-sm font-extrabold leading-tight rounded-lg bg-pb-bg/85 px-1.5',
          locked ? 'text-pb-text-light/70' : 'text-pb-dark',
        )}
      >
        {lesson.title}
      </span>
      {onUndo && (
        <button
          type="button"
          onClick={onUndo}
          className="mt-1 rounded-md bg-pb-dark/80 px-2 py-0.5 text-[11px] font-black text-white cursor-pointer hover:bg-pb-dark"
        >
          {t('adminUndoLesson')}
        </button>
      )}
    </>
  )
}
