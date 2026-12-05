import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { fetchLesson } from '../course/api'
import { buildPracticeLesson, pickMistakeIds } from '../course/practice'
import { useCourse } from '../course/useCourse'
import { useUiLang } from '../course/useUiLang'
import type { Lesson } from '../course/types'
import { Button } from '../components/ui/Button'
import { Mascot } from '../components/ui/Mascot'
import { useMistakesStore } from '../store/mistakesStore'
import { shuffleArray } from '../utils/shuffle'
import { LessonPlayer } from './LessonScreen'

type Load = { status: 'loading' } | { status: 'empty' } | { status: 'ready'; lesson: Lesson }

/** Route /practice — a short mixed session of the exercises missed before. */
export default function PracticeScreen() {
  const navigate = useNavigate()
  const { uiLang, t } = useUiLang()
  const course = useCourse()
  const [load, setLoad] = useState<Load>({ status: 'loading' })

  useEffect(() => {
    let alive = true
    const store = useMistakesStore.getState()
    const ids = pickMistakeIds(store.missed, course.slug)
    const lessonIds = [...new Set(ids.map((id) => store.missed[id].lessonId))]
    Promise.all(lessonIds.map((id) => fetchLesson(id, uiLang).catch(() => null)))
      .then((lessons) => {
        if (!alive) return
        const loaded = lessons.filter((l): l is Lesson => l !== null)
        const lesson = buildPracticeLesson(loaded, shuffleArray(ids), t('practiceTitle'))
        // Mistakes whose exercise no longer exists (content was replaced) are forgotten.
        const known = new Set(lesson?.exercises.map((e) => e.id))
        const stale = ids.filter((id) => !known.has(id))
        const loadedAll = loaded.length === lessonIds.length
        if (loadedAll && stale.length) useMistakesStore.getState().clear(stale)
        setLoad(lesson ? { status: 'ready', lesson } : { status: 'empty' })
      })
      .catch(() => alive && setLoad({ status: 'empty' }))
    return () => {
      alive = false
    }
  }, [course.slug, uiLang, t])

  if (load.status === 'ready') {
    return <LessonPlayer key={load.lesson.id} lesson={load.lesson} tree={null} practice />
  }
  return (
    <div className="h-dvh flex flex-col items-center justify-center gap-4 bg-pb-bg px-6 text-center">
      <Mascot mood={load.status === 'loading' ? 'idle' : 'happy'} size="lg" />
      {load.status === 'loading' ? (
        <p className="text-sm font-bold text-pb-text-light animate-pulse">{t('loading')}</p>
      ) : (
        <>
          <p className="font-black text-pb-dark text-lg">{t('practiceEmptyTitle')}</p>
          <p className="text-sm text-pb-text-light max-w-sm">{t('practiceEmptyBody')}</p>
          <Button onClick={() => navigate('/learn')}>{t('backToPath')}</Button>
        </>
      )}
    </div>
  )
}
