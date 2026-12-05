import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import type { SupabaseClient } from '@supabase/supabase-js'
import { motion } from 'motion/react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faChevronLeft, faHeart, faXmark } from '@fortawesome/free-solid-svg-icons'
import { fetchCourseTree, fetchLesson, prefetchLesson } from '../course/api'
import { buildExercise, type ExerciseView } from '../course/exercises'
import {
  canGoBack,
  createLessonState,
  isLessonComplete,
  lessonProgress,
  lessonReducer,
  lessonSummary,
  MAX_HEARTS,
} from '../course/lessonMachine'
import { languageName, type stringsFor } from '../course/strings'
import { useCourse } from '../course/useCourse'
import { useUiLang } from '../course/useUiLang'
import { gradeText, isPass } from '../course/text'
import type { CourseTree, Lesson } from '../course/types'
import { useSpeaker } from '../course/useSpeaker'
import { BankExercise } from '../components/lesson/BankExercise'
import { ChoiceExercise } from '../components/lesson/ChoiceExercise'
import { ExplanationCard } from '../components/lesson/ExplanationCard'
import { FeedbackBar, type Feedback } from '../components/lesson/FeedbackBar'
import { LessonSummary } from '../components/lesson/LessonSummary'
import { OutOfHearts } from '../components/lesson/OutOfHearts'
import { TypeExercise } from '../components/lesson/TypeExercise'
import { TypeExerciseHint } from '../components/lesson/TypeExerciseHint'
import { Button } from '../components/ui/Button'
import { Mascot, type MascotMood } from '../components/ui/Mascot'
import { useAudio } from '../hooks/useAudio'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthProvider'
import { SaveProgressSheet } from '../components/auth/SaveProgressSheet'
import { type LessonAnswer } from '../course/progressSync'
import { reportLessonQueued } from '../course/reportQueue'
import { adminCompleteLesson } from '../admin/adminApi'
import { useIsAdmin } from '../admin/useIsAdmin'
import { AdminLessonBar } from '../components/admin/AdminLessonBar'
import { useCourseProgressStore } from '../store/courseProgressStore'
import { useMistakesStore } from '../store/mistakesStore'
import { useProgressStore } from '../store/progressStore'
import { shuffleArray } from '../utils/shuffle'

type Strings = ReturnType<typeof stringsFor>

type Load =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; lesson: Lesson; tree: CourseTree | null }

function nextLessonId(tree: CourseTree | null, lessonId: string): string | null {
  const ids = tree?.units.flatMap((u) => u.lessons.map((l) => l.id)) ?? []
  const i = ids.indexOf(lessonId)
  return i >= 0 && i + 1 < ids.length ? ids[i + 1] : null
}

/** Route /lesson/:lessonId — loads the lesson, then hands it to the player. */
/** The one thing to pick or type, not the whole sentence around it (the owner's "show answer"). */
function exactAnswer(view: ExerciseView): string {
  return view.kind === 'choice'
    ? (view.options.find((o) => o.id === view.answerId)?.text ?? view.solution)
    : view.solution
}

export default function LessonScreen() {
  const { lessonId = '' } = useParams()
  const [load, setLoad] = useState<Load>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const { uiLang, t } = useUiLang()
  const course = useCourse()

  useEffect(() => {
    let alive = true
    Promise.all([
      fetchLesson(lessonId, uiLang),
      fetchCourseTree(course.slug, uiLang).catch(() => null),
    ])
      .then(([lesson, tree]) => {
        if (alive) setLoad({ status: 'ready', lesson, tree })
      })
      .catch((e: unknown) => {
        if (alive) setLoad({ status: 'error', message: e instanceof Error ? e.message : String(e) })
      })
    return () => {
      alive = false
    }
  }, [lessonId, attempt, uiLang, course.slug])

  if (load.status === 'loading') {
    return (
      <div className="h-dvh flex flex-col items-center justify-center gap-4 bg-pb-bg">
        <Mascot mood="idle" size="lg" />
        <p className="text-sm font-bold text-pb-text-light animate-pulse">{t('loading')}</p>
      </div>
    )
  }
  if (load.status === 'error') {
    return (
      <div className="h-dvh flex flex-col items-center justify-center gap-4 bg-pb-bg px-6 text-center">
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
    )
  }
  return <LessonPlayer key={load.lesson.id} lesson={load.lesson} tree={load.tree} />
}

/** A lesson, or (with `practice`) a mixed set of earlier mistakes that records no lesson progress. */
export function LessonPlayer({
  lesson,
  tree,
  practice = false,
}: {
  lesson: Lesson
  tree: CourseTree | null
  practice?: boolean
}) {
  const navigate = useNavigate()
  const { uiLang, t } = useUiLang()
  const { playSound } = useAudio()
  const recordLesson = useCourseProgressStore((s) => s.recordLesson)
  const updateStreak = useProgressStore((s) => s.updateStreak)
  const auth = useAuth()
  const [sheetOpen, setSheetOpen] = useState(false)
  const isAdmin = useIsAdmin()
  // First attempt per exercise, which the server grades; an owner shortcut flags the run.
  const firstAnswers = useRef(new Map<string, string>())
  const adminAssisted = useRef(false)

  const views = useMemo(() => {
    const map = new Map<string, ExerciseView>()
    for (const ex of lesson.exercises) {
      const view = buildExercise(ex, lesson.course, shuffleArray)
      if (view) map.set(ex.id, view)
    }
    return map
  }, [lesson])
  const skipped = lesson.exercises.length - views.size

  const [state, dispatch] = useReducer(lessonReducer, undefined, () =>
    createLessonState([...views.keys()], lesson.explanations.length, { practice }),
  )

  const currentId = state.phase === 'exercise' ? state.queue[state.position] : null
  const view = currentId ? (views.get(currentId) ?? null) : null
  const nextId = nextLessonId(tree, lesson.id)

  const finished = isLessonComplete(state)
  const summary = useMemo(() => lessonSummary(state), [state])
  const recorded = useRef(false)
  useEffect(() => {
    if (!finished || recorded.current) return
    recorded.current = true
    const passedIds = Object.keys(state.firstTry).filter((id) => state.firstTry[id])
    if (practice) {
      // Practising earlier mistakes: the ones got right now are fixed; no lesson, streak or report.
      useMistakesStore.getState().clear(passedIds)
      playSound('celebration')
      return
    }
    useMistakesStore
      .getState()
      .recordLesson(lesson.course.slug, lesson.id, summary.missed, passedIds)
    recordLesson(lesson.id, summary.accuracy)
    if (auth.userId) {
      const db = supabase as unknown as SupabaseClient
      if (adminAssisted.current) {
        void adminCompleteLesson(db, lesson.id)
      } else {
        const answers: LessonAnswer[] = [...firstAnswers.current].map(([exercise_id, answer]) => ({
          exercise_id,
          answer,
        }))
        void reportLessonQueued(db, auth.userId, lesson.id, answers)
      }
    }
    updateStreak()
    playSound('celebration')
    if (nextId) prefetchLesson(nextId, uiLang)
  }, [
    auth.userId,
    finished,
    lesson.id,
    nextId,
    playSound,
    practice,
    recordLesson,
    state.firstTry,
    summary.accuracy,
    summary.missed,
    lesson.course.slug,
    uiLang,
    updateStreak,
  ])

  const progress = lessonProgress(state)

  return (
    <div className="h-dvh w-full flex flex-col bg-pb-bg overflow-hidden">
      {!finished && (
        <header className="relative shrink-0 w-full max-w-3xl lg:max-w-4xl mx-auto px-5 sm:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2 flex items-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={() => navigate('/learn')}
            aria-label={t('close')}
            className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center text-pb-text-light hover:bg-black/5 cursor-pointer"
          >
            <FontAwesomeIcon icon={faXmark} className="text-xl" />
          </button>
          <button
            type="button"
            onClick={() => dispatch({ type: 'back' })}
            disabled={!canGoBack(state)}
            aria-label={t('previous')}
            className="w-10 h-10 -mx-2 rounded-full flex items-center justify-center text-pb-text-light hover:bg-black/5 cursor-pointer disabled:opacity-30 disabled:pointer-events-none"
          >
            <FontAwesomeIcon icon={faChevronLeft} className="text-lg" />
          </button>
          <div
            className="flex-1 h-4 rounded-full bg-black/6 overflow-hidden"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
          >
            <motion.div
              className="h-full rounded-full bg-pb-amber relative"
              initial={false}
              animate={{ width: `${Math.max(progress * 100, 3)}%` }}
              transition={{ type: 'spring', stiffness: 120, damping: 20 }}
            >
              <div className="absolute inset-x-2 top-1 h-1 rounded-full bg-white/40" />
            </motion.div>
          </div>
          {!practice && (
            <div
              className="flex items-center gap-1 text-pb-error"
              role="img"
              aria-label={`${t('heartsLabel')}: ${state.hearts}`}
            >
              {Array.from({ length: MAX_HEARTS }, (_, i) => (
                <motion.span
                  key={i}
                  animate={i < state.hearts ? { scale: 1 } : { scale: 0.85 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 14 }}
                >
                  <FontAwesomeIcon
                    icon={faHeart}
                    className={i < state.hearts ? 'text-lg' : 'text-lg opacity-25'}
                  />
                </motion.span>
              ))}
            </div>
          )}
          {isAdmin && !practice && (
            <AdminLessonBar
              key={`admin-${state.position}`}
              t={t}
              answer={state.phase === 'exercise' && view ? exactAnswer(view) : null}
              context={state.phase === 'exercise' && view ? view.solution : null}
              canPass={state.phase === 'exercise'}
              onPass={() => {
                adminAssisted.current = true
                if (!state.feedback) dispatch({ type: 'answer', correct: true })
                dispatch({ type: 'continue' })
              }}
              onFinish={() => {
                adminAssisted.current = true
                dispatch({ type: 'finish' })
              }}
            />
          )}
        </header>
      )}

      {state.phase === 'intro' && (
        <>
          <main className="flex-1 overflow-y-auto">
            <div className="max-w-3xl lg:max-w-4xl mx-auto px-5 sm:px-8 py-6 sm:py-10 min-h-full flex flex-col justify-center">
              <ExplanationCard
                explanation={lesson.explanations[state.introIndex]}
                sourceLang={lesson.course.source_lang}
                targetLang={lesson.course.target_lang}
                t={t}
              />
            </div>
          </main>
          <div className="shrink-0 border-t-2 border-pb-line bg-white">
            <div className="max-w-3xl lg:max-w-4xl mx-auto px-5 sm:px-8 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] flex items-center gap-3">
              <Button variant="ghost" onClick={() => dispatch({ type: 'skip_intro' })}>
                {t('skipIntro')}
              </Button>
              <span className="text-sm font-bold text-pb-text-light">
                {state.introIndex + 1} / {state.introCount}
              </span>
              <Button
                className="ml-auto sm:w-56"
                size="lg"
                onClick={() => dispatch({ type: 'next_intro' })}
                autoFocus
              >
                {state.introIndex + 1 < state.introCount ? t('next') : t('gotIt')}
              </Button>
            </div>
          </div>
        </>
      )}

      {state.phase === 'exercise' && view && (
        <ExerciseStage
          // A new key per position: a repeated exercise starts with a clean answer.
          key={state.position}
          view={view}
          uiLang={uiLang}
          t={t}
          onAnswer={(correct, answer) => {
            if (!firstAnswers.current.has(view.id)) firstAnswers.current.set(view.id, answer)
            dispatch({ type: 'answer', correct })
          }}
          onContinue={() => dispatch({ type: 'continue' })}
          streak={state.streak}
        />
      )}

      {state.phase === 'broke' && (
        <OutOfHearts
          hasAccount={auth.status === 'account'}
          onRevive={(hearts) => dispatch({ type: 'revive', hearts })}
          onLeave={() => navigate('/learn')}
          t={t}
        />
      )}

      <SaveProgressSheet open={sheetOpen} onClose={() => setSheetOpen(false)} uiLang={uiLang} />
      {finished && (
        <main className="flex-1 overflow-y-auto flex flex-col">
          <LessonSummary
            summary={summary}
            title={practice ? null : lesson.title}
            heading={practice ? 'practiceDone' : 'summaryTitle'}
            onBack={() => navigate('/learn')}
            onNext={!practice && nextId ? () => navigate(`/lesson/${nextId}`) : null}
            onSaveProgress={!practice && auth.status === 'guest' ? () => setSheetOpen(true) : null}
            t={t}
          />
          {skipped > 0 && (
            <p className="pb-6 px-6 text-center text-xs text-pb-text-light">{t('unsupported')}</p>
          )}
        </main>
      )}
    </div>
  )
}

interface ExerciseStageProps {
  view: ExerciseView
  uiLang: string
  t: Strings
  onAnswer: (correct: boolean, answer: string) => void
  streak: number
  onContinue: () => void
}

/** One exercise attempt: holds the learner's answer until it is checked. */
function ExerciseStage({ view, uiLang, t, onAnswer, onContinue, streak }: ExerciseStageProps) {
  const say = useSpeaker()
  const { playSound } = useAudio()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [typed, setTyped] = useState('')
  const [feedback, setFeedback] = useState<Feedback | null>(null)

  // Listening exercises play once on their own.
  useEffect(() => {
    if (view.kind !== 'bank' && view.listen && !view.prompt) {
      const listen = view.listen
      const id = window.setTimeout(() => say(listen), 350)
      return () => window.clearTimeout(id)
    }
  }, [view, say])

  const canCheck =
    !feedback &&
    (view.kind === 'choice'
      ? selectedId !== null
      : view.kind === 'bank'
        ? picked.length > 0
        : typed.trim() !== '')

  const check = useCallback(() => {
    if (!canCheck) return
    let correct: boolean
    let answer: string
    let note: string | null = null
    if (view.kind === 'choice') {
      correct = selectedId === view.answerId
      answer = selectedId ?? ''
    } else if (view.kind === 'bank') {
      const text = picked.map((id) => view.tiles.find((tl) => tl.id === id)?.text ?? '').join(' ')
      // Tiles are whole words: only an exact sentence counts.
      correct = gradeText(text, view.accepted).verdict === 'correct'
      answer = text
    } else {
      const grade = gradeText(typed, view.accepted)
      answer = typed
      correct = isPass(grade.verdict)
      if (grade.verdict === 'accent') note = t('accentNote', { answer: grade.matched })
      if (grade.verdict === 'typo') note = t('typoNote', { answer: grade.matched })
    }
    setFeedback({ correct, note, solution: view.solution, solutionAudio: view.solutionAudio })
    playSound(correct ? 'correct' : 'wrong')
    say(view.solutionAudio)
    onAnswer(correct, answer)
  }, [canCheck, view, selectedId, picked, typed, t, playSound, say, onAnswer])

  const submit = useCallback(
    () => (feedback ? onContinue() : check()),
    [feedback, onContinue, check],
  )

  // Enter = check / continue. Buttons and the text field handle Enter themselves.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.defaultPrevented) return
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLButtonElement) return
      submit()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [submit])

  const mood: MascotMood = !feedback ? 'idle' : feedback.correct ? 'happy' : 'sad'

  const instruction = t(`instruction_${view.instruction}`, {
    lang: view.kind === 'type' ? languageName(uiLang, view.answerLang) : '',
  })

  return (
    <>
      <main className="flex-1 overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.22 }}
          className="max-w-3xl lg:max-w-4xl mx-auto px-5 sm:px-8 py-6 sm:py-10 lg:py-14 flex flex-col gap-6 lg:gap-8 min-h-full justify-start lg:justify-center"
        >
          <h1 className="text-lg sm:text-xl font-black text-pb-text-light">{instruction}</h1>
          {view.kind === 'choice' && (
            <ChoiceExercise
              view={view}
              selectedId={selectedId}
              answered={!!feedback}
              mood={mood}
              onSelect={(id) => {
                setSelectedId(id)
                playSound('click')
              }}
              t={t}
            />
          )}
          {view.kind === 'bank' && (
            <BankExercise
              view={view}
              picked={picked}
              answered={!!feedback}
              mood={mood}
              onChange={setPicked}
              t={t}
            />
          )}
          {view.kind === 'type' && (
            <>
              <TypeExercise
                view={view}
                value={typed}
                answered={!!feedback}
                mood={mood}
                uiLang={uiLang}
                onChange={setTyped}
                onSubmit={submit}
                t={t}
              />
              {!feedback && (
                <TypeExerciseHint lang={view.answerLang} onInsert={(c) => setTyped((v) => v + c)} />
              )}
            </>
          )}
        </motion.div>
      </main>
      <FeedbackBar
        feedback={feedback}
        canCheck={canCheck}
        onCheck={check}
        onContinue={onContinue}
        streak={streak}
        t={t}
      />
    </>
  )
}
