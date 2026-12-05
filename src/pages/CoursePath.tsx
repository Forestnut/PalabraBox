import { useEffect, useMemo, useRef, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faArrowLeft,
  faRotateLeft,
  faCheckDouble,
  faCheck,
  faDumbbell,
  faFire,
  faLock,
  faPlay,
} from '@fortawesome/free-solid-svg-icons'
import { fetchCourseTree, prefetchLesson } from '../course/api'
import {
  lessonIdsFrom,
  lessonIdsThrough,
  lessonStatuses,
  type LessonStatus,
} from '../course/pathStatus'
import { type StringKey } from '../course/strings'
import { useCourse } from '../course/useCourse'
import { useUiLang } from '../course/useUiLang'
import type { CourseLessonRef, CourseTree, CourseUnit } from '../course/types'
import { unitIcon } from '../course/unitIcons'
import { adminCompleteThrough, adminResetMyProgress, adminUndoFrom } from '../admin/adminApi'
import { useIsAdmin } from '../admin/useIsAdmin'
import { supabase } from '../lib/supabase'
import { Button } from '../components/ui/Button'
import { Mascot } from '../components/ui/Mascot'
import { useCourseProgressStore } from '../store/courseProgressStore'
import { missedCount, useMistakesStore } from '../store/mistakesStore'
import { useProgressStore } from '../store/progressStore'
import { cn } from '../utils/cn'

type Load =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; tree: CourseTree }

/** Unit colour themes, cycled. */
const THEMES = [
  {
    band: 'bg-pb-amber',
    node: 'bg-pb-amber shadow-[0_6px_0_0_#ad570f]',
    ring: 'ring-amber-200',
    stroke: 'stroke-pb-amber',
  },
  {
    band: 'bg-pb-emerald',
    node: 'bg-pb-emerald shadow-[0_6px_0_0_#0f5440]',
    ring: 'ring-emerald-200',
    stroke: 'stroke-pb-emerald',
  },
  {
    band: 'bg-[#2b5f8a]',
    node: 'bg-[#2b5f8a] shadow-[0_6px_0_0_#173a57]',
    ring: 'ring-sky-200',
    stroke: 'stroke-[#2b5f8a]',
  },
  {
    band: 'bg-[#8a3b5c]',
    node: 'bg-[#8a3b5c] shadow-[0_6px_0_0_#51223a]',
    ring: 'ring-pink-200',
    stroke: 'stroke-[#8a3b5c]',
  },
]

/** Horizontal zigzag of the path, in rem (1rem = 16px; the connector SVG relies on that). */
const OFFSETS = [0, 3.5, 5, 3.5, 0, -3.5, -5, -3.5]
const ROW = 132 // px per lesson row
const NODE_CENTER = 36 // px from the top of a row to the centre of its node
const HEADER_H = 190 // px, rough height of a chapter's banner plus spacing (scroll estimate only)

export default function CoursePath() {
  const navigate = useNavigate()
  const { uiLang, t } = useUiLang()
  const course = useCourse()
  const [load, setLoad] = useState<Load>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const progress = useCourseProgressStore((s) => s.lessons)
  const streakDays = useProgressStore((s) => s.streakDays)
  const mistakes = useMistakesStore((s) => missedCount(s.missed, course.slug))
  const isAdmin = useIsAdmin()
  const recordMany = useCourseProgressStore((s) => s.recordMany)
  const replaceLessons = useCourseProgressStore((s) => s.replaceLessons)
  const [adminNote, setAdminNote] = useState<string | null>(null)

  const db = supabase as unknown as SupabaseClient
  const units = load.status === 'ready' ? load.tree.units : []
  /** The path is linear: completing a lesson completes everything before it, in one step. */
  const completeThrough = async (lesson: CourseLessonRef) => {
    const n = await adminCompleteThrough(db, lesson.id)
    if (n === null) return setAdminNote(t('adminFailed'))
    recordMany(lessonIdsThrough(units, lesson.id), 1)
    setAdminNote(t('adminUnitDone', { n }))
  }
  /** ...and taking one back takes back everything after it. */
  const undoFrom = async (lesson: CourseLessonRef) => {
    const n = await adminUndoFrom(db, lesson.id)
    if (n === null) return setAdminNote(t('adminFailed'))
    const rest = { ...useCourseProgressStore.getState().lessons }
    for (const id of lessonIdsFrom(units, lesson.id)) delete rest[id]
    replaceLessons(rest)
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
    fetchCourseTree(course.slug, uiLang)
      .then((tree) => {
        if (alive) setLoad({ status: 'ready', tree })
      })
      .catch((e: unknown) => {
        if (alive) setLoad({ status: 'error', message: e instanceof Error ? e.message : String(e) })
      })
    return () => {
      alive = false
    }
  }, [attempt, uiLang, course.slug])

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
    if (current) prefetchLesson(current.id, uiLang)
  }, [current, uiLang])

  // Bring Boxik's lesson into view: on arrival, and again after finishing a lesson.
  const currentId = current?.id
  useEffect(() => {
    if (!currentId) return
    const id = window.requestAnimationFrame(() =>
      document.getElementById('current-lesson')?.scrollIntoView({ block: 'center' }),
    )
    return () => window.cancelAnimationFrame(id)
  }, [currentId, tree])

  // Which chapter is under the header while scrolling, so the header can always say where you are.
  const [viewUnitId, setViewUnitId] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = scrollRef.current
    if (!box || !tree) return
    let frame = 0
    const update = () => {
      frame = 0
      const line = box.getBoundingClientRect().top + 120
      let active = tree.units[0]?.id ?? null
      for (const unit of tree.units) {
        const el = document.getElementById(`unit-${unit.id}`)
        if (el && el.getBoundingClientRect().top <= line) active = unit.id
      }
      setViewUnitId(active)
    }
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update)
    }
    update()
    box.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      box.removeEventListener('scroll', onScroll)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [tree])
  const viewUnit = tree?.units.find((u) => u.id === viewUnitId) ?? null
  const viewUnitIndex = viewUnit && tree ? tree.units.indexOf(viewUnit) : -1

  const open = (lesson: CourseLessonRef) => navigate(`/lesson/${lesson.id}`)

  return (
    <div
      ref={scrollRef}
      className="h-[calc(100dvh-var(--pb-tabbar))] w-full overflow-y-auto overscroll-contain bg-pb-bg"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-8 pb-20">
        <header className="sticky top-0 z-30 -mx-4 sm:-mx-8 px-4 sm:px-8 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 mb-2 flex items-center gap-3 bg-white/95 backdrop-blur border-b-2 border-pb-line">
          <button
            type="button"
            onClick={() => navigate('/menu')}
            aria-label={t('back')}
            className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center bg-white border-2 border-pb-line shadow-soft text-pb-dark cursor-pointer active:translate-y-0.5"
          >
            <FontAwesomeIcon icon={faArrowLeft} />
          </button>
          {tree && (
            <div className="min-w-0">
              <h1 className="truncate text-base sm:text-2xl font-black text-pb-dark leading-tight">
                {tree.title}
              </h1>
              {viewUnit && (
                <p className="xl:hidden truncate text-xs font-extrabold text-pb-text-light leading-tight">
                  {t('unit', { n: viewUnitIndex + 1 })} · {viewUnit.title}
                </p>
              )}
            </div>
          )}
          {tree && (
            <span className="ml-auto lg:hidden inline-flex items-center gap-1.5 rounded-full bg-orange-50 border-2 border-orange-100 px-3 py-1 text-sm font-black text-pb-dark">
              <FontAwesomeIcon icon={faFire} className="pb-flame text-pb-amber-ink" />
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
              className="hidden xl:block sticky top-24 order-1 rounded-2xl bg-white p-3 shadow-glass border-2 border-pb-line"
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
                            'w-9 h-9 shrink-0 rounded-xl flex items-center justify-center text-white text-sm',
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

            <aside className="lg:order-3 lg:sticky lg:top-24 mb-6 lg:mb-0 flex flex-col gap-4">
              <div className="hidden lg:flex rounded-2xl bg-white p-5 shadow-glass border-2 border-pb-line flex-col gap-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-base font-black text-pb-dark">{t('yourProgress')}</h2>
                  <span className="text-xs font-bold text-pb-text-light">
                    {t('lessonsDone', { done: doneCount, total: allLessons.length })}
                  </span>
                </div>
                <div className="h-3 rounded-full bg-pb-sand overflow-hidden">
                  <motion.div
                    className="h-full rounded-full bg-pb-emerald"
                    initial={{ width: 0 }}
                    animate={{
                      width: `${allLessons.length ? (doneCount / allLessons.length) * 100 : 0}%`,
                    }}
                  />
                </div>
                <div className="flex items-center gap-2 text-sm font-extrabold text-pb-dark">
                  <FontAwesomeIcon icon={faFire} className="text-pb-amber-ink" />
                  {t(streakDays === 1 ? 'streakDaysOne' : 'streakDaysMany', { n: streakDays })}
                </div>
              </div>

              {current && (
                <div className="rounded-2xl bg-white p-5 shadow-glass border-2 border-pb-line">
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
              {mistakes > 0 && (
                <div className="rounded-2xl bg-white p-5 shadow-glass border-2 border-pb-line">
                  <p className="text-xs font-black uppercase tracking-widest text-pb-text-light">
                    {t('practiceTitle')}
                  </p>
                  <p className="mt-0.5 text-lg font-extrabold text-pb-dark leading-snug">
                    {t('practiceCardBody', { n: mistakes })}
                  </p>
                  <Button
                    variant="ghost"
                    className="mt-3 w-full"
                    onClick={() => navigate('/practice')}
                  >
                    <FontAwesomeIcon icon={faDumbbell} />
                    {t('practiceStart')}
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
                  onCompleteThrough={isAdmin ? (l) => void completeThrough(l) : null}
                  onUndoFrom={isAdmin ? (l) => void undoFrom(l) : null}
                  unlockAll={isAdmin}
                  t={t}
                />
              ))}
              {isAdmin && (
                <div className="mx-auto flex w-full max-w-sm flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-pb-amber/60 bg-white p-4 text-center shadow-soft">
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
  /** Owner test tool: completes this lesson and everything before it; null for everyone else. */
  onCompleteThrough: ((lesson: CourseLessonRef) => void) | null
  /** Owner test tool: takes this lesson and everything after it back. */
  onUndoFrom: ((lesson: CourseLessonRef) => void) | null
  /** Owner test tool: locked lessons can be opened. */
  unlockAll: boolean
  t: (key: StringKey, vars?: Record<string, string | number>) => string
}

function UnitSection({
  unit,
  index,
  statuses,
  onOpen,
  onCompleteThrough,
  onUndoFrom,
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
      className="scroll-mt-20"
      // Off-screen chapters are skipped by layout and paint: keeps fast scrolling smooth.
      style={{
        contentVisibility: 'auto',
        containIntrinsicSize: `auto ${HEADER_H + unit.lessons.length * ROW}px`,
      }}
    >
      <div
        className={cn(
          'rounded-2xl text-white p-5 sm:p-6 flex items-center gap-4 shadow-[0_4px_0_0_rgba(29,22,17,0.25)]',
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
          {onCompleteThrough && onUndoFrom && unit.lessons.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onCompleteThrough(unit.lessons[unit.lessons.length - 1])}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 min-h-9 py-1.5 text-xs font-black text-pb-dark cursor-pointer shadow-[0_2px_0_0_rgba(29,22,17,0.25)] active:translate-y-0.5 active:shadow-none"
              >
                <FontAwesomeIcon icon={faCheck} />
                {t('adminCompleteUnit')}
              </button>
              <button
                type="button"
                onClick={() => onUndoFrom(unit.lessons[0])}
                className="inline-flex items-center gap-1.5 rounded-full border-2 border-white/70 px-3.5 min-h-9 py-1 text-xs font-black text-white cursor-pointer hover:bg-white/15 active:translate-y-0.5"
              >
                <FontAwesomeIcon icon={faRotateLeft} />
                {t('adminUndoUnit')}
              </button>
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
                id={status === 'current' ? 'current-lesson' : undefined}
                className="absolute left-1/2 w-40 -ml-20 flex flex-col items-center"
                style={{ top: j * ROW, transform: `translateX(${offset}rem)` }}
              >
                <LessonNode
                  lesson={lesson}
                  status={status}
                  unlocked={unlockAll}
                  onUndo={onUndoFrom && status === 'done' ? () => onUndoFrom(lesson) : null}
                  onCompleteHere={
                    onCompleteThrough && status !== 'done' ? () => onCompleteThrough(lesson) : null
                  }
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
  onCompleteHere: (() => void) | null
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
  onCompleteHere,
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
              'flex absolute top-1/2 -translate-y-1/2 items-center gap-2 pointer-events-none',
              bubbleLeft ? 'right-full mr-5 flex-row-reverse' : 'left-full ml-5',
            )}
          >
            <Mascot mood="happy" size="sm" />
            <span className="hidden sm:inline whitespace-nowrap rounded-2xl bg-white px-3 py-2 text-sm font-black text-pb-dark shadow-glass border-2 border-pb-line">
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
        {onCompleteHere && (
          <button
            type="button"
            onClick={onCompleteHere}
            aria-label={t('adminCompleteThrough')}
            title={t('adminCompleteThrough')}
            className="absolute -bottom-1 -right-3 w-8 h-8 min-h-0 rounded-full bg-white border-2 border-pb-line shadow-[0_2px_0_0_#e6dfd2] flex items-center justify-center text-pb-text-light text-xs cursor-pointer hover:text-pb-dark active:translate-y-0.5 active:shadow-none"
          >
            <FontAwesomeIcon icon={faCheckDouble} />
          </button>
        )}
        {onUndo && (
          <button
            type="button"
            onClick={onUndo}
            aria-label={t('adminUndoLesson')}
            title={t('adminUndoLesson')}
            className="absolute -bottom-1 -right-3 w-8 h-8 min-h-0 rounded-full bg-white border-2 border-pb-line shadow-[0_2px_0_0_#e6dfd2] flex items-center justify-center text-pb-text-light text-xs cursor-pointer hover:text-pb-dark active:translate-y-0.5 active:shadow-none"
          >
            <FontAwesomeIcon icon={faRotateLeft} />
          </button>
        )}
      </div>
      <span
        className={cn(
          'mt-2 text-center text-sm font-extrabold leading-tight rounded-lg bg-pb-bg/85 px-1.5',
          locked ? 'text-pb-text-light/70' : 'text-pb-dark',
        )}
      >
        {lesson.title}
      </span>
    </>
  )
}
