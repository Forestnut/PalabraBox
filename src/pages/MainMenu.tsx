import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faPlay,
  faLayerGroup,
  faShirt,
  faGear,
  faFire,
  faBookOpen,
  faCloud,
  faShieldHalved,
} from '@fortawesome/free-solid-svg-icons'
import { CourseSwitcher } from '../components/course/CourseSwitcher'
import { DailyQuests } from '../components/course/DailyQuests'
import { NamePrompt } from '../components/auth/NamePrompt'
import { RoamingBoxik } from '../components/ui/RoamingBoxik'
import { BoxikBubble } from '../components/ui/BoxikBubble'
import { useBoxikSpeech } from '../boxik/useBoxikSpeech'
import { PageTransition } from '../components/layout/PageTransition'
import { Button } from '../components/ui/Button'
import { useAuth } from '../auth/AuthProvider'
import { useIsAdmin } from '../admin/useIsAdmin'
import { SaveProgressSheet } from '../components/auth/SaveProgressSheet'
import { DEFAULT_COURSE_SLUG, fetchCourseTree } from '../course/api'
import type { CourseTree } from '../course/types'
import { useUiLang } from '../course/useUiLang'
import { useCourseProgressStore } from '../store/courseProgressStore'
import { useProgressStore } from '../store/progressStore'

const chipClass =
  'h-11 px-4 inline-flex items-center gap-2 rounded-full bg-white border-2 border-pb-line shadow-soft text-sm font-extrabold text-pb-dark cursor-pointer'
const roundClass =
  'w-11 h-11 flex items-center justify-center rounded-full bg-white border-2 border-pb-line shadow-soft text-pb-text-light cursor-pointer'

export default function MainMenu() {
  const navigate = useNavigate()
  const auth = useAuth()
  const isAdmin = useIsAdmin()
  const [sheetOpen, setSheetOpen] = useState(false)
  const [nick, setNick] = useState<string | null>(null)
  const { uiLang, t } = useUiLang()
  const [tree, setTree] = useState<CourseTree | null>(null)
  const done = useCourseProgressStore((s) => s.lessons)
  const streakDays = useProgressStore((s) => s.streakDays)
  const updateStreak = useProgressStore((s) => s.updateStreak)
  const { line, poke } = useBoxikSpeech({
    hour: new Date().getHours(),
    streak: streakDays,
    name: nick,
    account: auth.status === 'account',
  })

  useEffect(() => {
    const id = window.setTimeout(updateStreak, 0)
    return () => window.clearTimeout(id)
  }, [updateStreak])

  useEffect(() => {
    let alive = true
    fetchCourseTree(DEFAULT_COURSE_SLUG, uiLang)
      .then((tr) => alive && setTree(tr))
      .catch(() => alive && setTree(null))
    return () => {
      alive = false
    }
  }, [uiLang])

  const lessons = tree?.units.flatMap((u) => u.lessons) ?? []
  const doneCount = lessons.filter((l) => done[l.id]).length
  const percent = lessons.length ? Math.round((doneCount / lessons.length) * 100) : 0

  return (
    <PageTransition className="bg-pb-bg text-pb-dark relative overflow-y-auto">
      <div className="mx-auto w-full max-w-xl px-5 sm:px-6 min-h-full flex flex-col pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {/* Top bar: course / account on the left, tools on the right */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <CourseSwitcher />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && (
              <motion.button
                onClick={() => navigate('/admin')}
                className="w-11 h-11 flex items-center justify-center rounded-full bg-pb-dark text-white shadow-soft cursor-pointer"
                whileTap={{ scale: 0.92 }}
                aria-label={t('adminOpenPanel')}
              >
                <FontAwesomeIcon icon={faShieldHalved} className="text-base" />
              </motion.button>
            )}
            <motion.button
              onClick={() => navigate('/settings')}
              className={roundClass}
              whileHover={{ rotate: 45 }}
              whileTap={{ scale: 0.92 }}
              aria-label={t('settingsOpen')}
            >
              <FontAwesomeIcon icon={faGear} className="text-base" />
            </motion.button>
          </div>
        </div>

        {/* Hero + actions, centred in the free space */}
        <div className="flex-1 flex flex-col items-center justify-center gap-4 [@media(min-height:760px)]:gap-5 py-3">
          <div className="flex flex-col items-center gap-3">
            <div className="relative">
              <RoamingBoxik mood="happy" size="hero" onPoke={poke}>
                <BoxikBubble line={line} />
              </RoamingBoxik>
            </div>
            <div className="text-center">
              <h1 className="text-4xl sm:text-5xl font-black tracking-tight">
                Palabra<span className="text-pb-amber-ink">Box</span>
              </h1>
              <p className="text-sm text-pb-text-light font-semibold mt-1 [@media(max-height:700px)]:hidden">
                {t('menuTagline')}
              </p>
            </div>
          </div>

          <div className="w-full flex flex-col gap-3">
            <Button size="lg" onClick={() => navigate('/learn')}>
              <FontAwesomeIcon icon={faPlay} className="mr-2 text-base" />
              {t('menuPlay').toUpperCase()}
            </Button>
            {/* On phones and tablets the tab bar already leads to the flashcards. */}
            <Button
              variant="secondary"
              size="lg"
              className="hidden lg:flex"
              onClick={() => navigate('/cards')}
            >
              <FontAwesomeIcon icon={faLayerGroup} className="mr-2 text-base" />
              {t('menuCards').toUpperCase()}
            </Button>
            <Button
              variant="ghost"
              size="lg"
              className="hidden lg:flex"
              onClick={() => navigate('/shop')}
            >
              <FontAwesomeIcon icon={faShirt} className="mr-2 text-base" />
              {t('shopTitle').toUpperCase()}
            </Button>
          </div>

          {/* Progress: three facts, nothing else */}
          <section className="w-full rounded-2xl bg-white border-2 border-pb-line shadow-glass p-4 flex flex-col gap-3">
            <div className="flex items-baseline justify-between px-1">
              <h2 className="text-base font-black">{t('yourProgress')}</h2>
              {lessons.length > 0 && (
                <span className="text-xs font-bold text-pb-text-light">
                  {t('lessonsDone', { done: doneCount, total: lessons.length })}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 [@media(max-height:700px)]:hidden">
              <div className="rounded-xl bg-orange-50 border-2 border-orange-100 px-3 py-2.5 flex items-center gap-3">
                <FontAwesomeIcon icon={faFire} className="text-pb-amber-ink text-xl" />
                <div className="leading-tight">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-pb-text-light">
                    {t('streakTitle')}
                  </div>
                  <div className="text-lg font-black">
                    {t(streakDays === 1 ? 'streakDaysOne' : 'streakDaysMany', { n: streakDays })}
                  </div>
                </div>
              </div>
              <div className="rounded-xl bg-emerald-50 border-2 border-emerald-100 px-3 py-2.5 flex items-center gap-3">
                <FontAwesomeIcon icon={faBookOpen} className="text-pb-emerald text-xl" />
                <div className="leading-tight">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-pb-text-light">
                    {t('lessonsTile')}
                  </div>
                  <div className="text-lg font-black">{doneCount}</div>
                </div>
              </div>
            </div>
            <div
              className="h-3 rounded-full bg-pb-sand overflow-hidden"
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <motion.div
                className="h-full rounded-full bg-pb-emerald"
                initial={{ width: 0 }}
                animate={{ width: `${percent}%` }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
              />
            </div>
          </section>

          {auth.status === 'account' && <DailyQuests />}
        </div>

        {/* Footer: account nudge + sponsor, quiet */}
        <footer className="flex flex-col items-center gap-2 pt-1 pb-1">
          {(auth.status === 'guest' || auth.status === 'account') && (
            <button
              type="button"
              onClick={() =>
                auth.status === 'account' ? navigate('/profile') : setSheetOpen(true)
              }
              className={`${chipClass} max-w-full`}
            >
              <FontAwesomeIcon icon={faCloud} className="text-pb-amber-ink" />
              <span className="truncate">
                {auth.status === 'guest'
                  ? t('saveProgress')
                  : (auth.email ?? t('signedInAs', { email: '' }))}
              </span>
            </button>
          )}
          <a
            href="https://www.asociacionarrabal.org"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 opacity-70 hover:opacity-100 transition-opacity"
            aria-label="Asociación Arrabal"
          >
            <span className="text-[10px] font-bold text-pb-text-light uppercase tracking-widest">
              {t('supportedBy')}
            </span>
            <img
              src="/ArrabalLogo.png"
              alt="Asociación Arrabal"
              className="h-7 w-auto"
              loading="lazy"
            />
          </a>
        </footer>
        <NamePrompt onName={setNick} />
        <SaveProgressSheet open={sheetOpen} onClose={() => setSheetOpen(false)} uiLang={uiLang} />
      </div>
    </PageTransition>
  )
}
