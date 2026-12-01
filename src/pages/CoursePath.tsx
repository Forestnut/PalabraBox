import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowLeft, faCheck, faLock, faPlay } from '@fortawesome/free-solid-svg-icons'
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
import { Button } from '../components/ui/Button'
import { Mascot } from '../components/ui/Mascot'
import { useCourseProgressStore } from '../store/courseProgressStore'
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
  },
  {
    band: 'from-pb-emerald to-[#2fa37a]',
    node: 'bg-pb-emerald shadow-[0_6px_0_0_#035c3a]',
    ring: 'ring-emerald-200',
  },
  {
    band: 'from-[#1c7ed6] to-[#4dabf7]',
    node: 'bg-[#1c7ed6] shadow-[0_6px_0_0_#1864ab]',
    ring: 'ring-sky-200',
  },
  {
    band: 'from-[#c2255c] to-[#f06595]',
    node: 'bg-[#d6336c] shadow-[0_6px_0_0_#a61e4d]',
    ring: 'ring-pink-200',
  },
]

/** Horizontal zigzag of the path, in rem. */
const OFFSETS = [0, 3.5, 5, 3.5, 0, -3.5, -5, -3.5]

export default function CoursePath() {
  const navigate = useNavigate()
  const t = useMemo(() => stringsFor(DEFAULT_UI_LANG), [])
  const [load, setLoad] = useState<Load>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const progress = useCourseProgressStore((s) => s.lessons)

  useEffect(() => {
    let alive = true
    fetchCourseTree(DEFAULT_COURSE_SLUG, DEFAULT_UI_LANG)
      .then((tree) => alive && setLoad({ status: 'ready', tree }))
      .catch(
        (e: unknown) =>
          alive &&
          setLoad({ status: 'error', message: e instanceof Error ? e.message : String(e) }),
      )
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

  useEffect(() => {
    if (current) prefetchLesson(current.id, DEFAULT_UI_LANG)
  }, [current])

  return (
    <div className="h-dvh w-full overflow-y-auto bg-pb-bg">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-16">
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
            <div className="min-w-0">
              <h1 className="text-lg sm:text-2xl font-black text-pb-dark leading-tight">
                {tree.title}
              </h1>
            </div>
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
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10 lg:items-start">
            <aside className="lg:order-2 lg:sticky lg:top-6 mb-6 lg:mb-0">
              <div className="rounded-3xl bg-white p-5 shadow-glass ring-1 ring-black/5 flex lg:flex-col items-center gap-4 lg:text-center">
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
                  {current && (
                    <div className="mt-4">
                      <p className="text-xs font-black uppercase tracking-widest text-pb-text-light">
                        {t('upNext')}
                      </p>
                      <p className="mt-0.5 font-extrabold text-pb-dark">{current.title}</p>
                      <Button
                        className="mt-3 w-full"
                        onClick={() => navigate(`/lesson/${current.id}`)}
                      >
                        <FontAwesomeIcon icon={faPlay} />
                        {t('start')}
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </aside>

            <div className="lg:order-1 flex flex-col gap-10">
              {tree.units.map((unit, i) => (
                <UnitSection
                  key={unit.id}
                  unit={unit}
                  index={i}
                  statuses={statuses}
                  onOpen={(l) => navigate(`/lesson/${l.id}`)}
                  t={t}
                />
              ))}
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
  t: (key: StringKey, vars?: Record<string, string | number>) => string
}

function UnitSection({ unit, index, statuses, onOpen, t }: UnitSectionProps) {
  const theme = THEMES[index % THEMES.length]
  return (
    <section aria-labelledby={`unit-${unit.id}`}>
      <div
        className={cn(
          'rounded-3xl bg-linear-to-br text-white p-5 sm:p-6 flex items-center gap-4',
          theme.band,
        )}
      >
        <div className="min-w-0 flex-1">
          <p className="text-xs font-black uppercase tracking-widest text-white/80">
            {t('unit', { n: index + 1 })}
            {unit.cefr ? ` · ${unit.cefr}` : ''}
          </p>
          <h2 id={`unit-${unit.id}`} className="text-xl sm:text-2xl font-black leading-tight">
            {unit.title}
          </h2>
          {unit.description && (
            <p className="mt-1 text-sm sm:text-base font-semibold text-white/90">
              {unit.description}
            </p>
          )}
        </div>
        <div className="shrink-0 w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/20 flex items-center justify-center text-2xl sm:text-3xl">
          <FontAwesomeIcon icon={unitIcon(unit.icon_key)} />
        </div>
      </div>

      <ol className="mt-6 flex flex-col items-center gap-5">
        {unit.lessons.map((lesson, j) => (
          <li
            key={lesson.id}
            style={{ transform: `translateX(${OFFSETS[j % OFFSETS.length]}rem)` }}
          >
            <LessonNode
              lesson={lesson}
              status={statuses[lesson.id] ?? 'locked'}
              nodeClass={theme.node}
              ringClass={theme.ring}
              onOpen={() => onOpen(lesson)}
              t={t}
            />
          </li>
        ))}
      </ol>
    </section>
  )
}

interface LessonNodeProps {
  lesson: CourseLessonRef
  status: LessonStatus
  nodeClass: string
  ringClass: string
  onOpen: () => void
  t: (key: StringKey) => string
}

function LessonNode({ lesson, status, nodeClass, ringClass, onOpen, t }: LessonNodeProps) {
  const locked = status === 'locked'
  return (
    <div className="flex flex-col items-center gap-2 w-40">
      <motion.button
        type="button"
        disabled={locked}
        onClick={onOpen}
        whileTap={locked ? undefined : { y: 4 }}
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
      <span
        className={cn(
          'text-center text-sm font-extrabold leading-tight',
          locked ? 'text-pb-text-light/70' : 'text-pb-dark',
        )}
      >
        {lesson.title}
      </span>
    </div>
  )
}
