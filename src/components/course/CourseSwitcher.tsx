import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCheck, faChevronDown, faXmark } from '@fortawesome/free-solid-svg-icons'
import { useUiLang } from '../../course/useUiLang'
import { languageLabel, languageName, type StringKey } from '../../course/strings'
import { CourseFlag, Flag } from '../ui/Flag'
import { UI_LANGS, useSettingsStore, type UiLang } from '../../store/settingsStore'
import { cn } from '../../utils/cn'

const UI_LANG_NAMES: Record<UiLang, string> = { es: 'Español', en: 'English', pl: 'Polski' }

type Lang = 'es' | 'en' | 'pl'

/** The 3x3 language matrix. Only the first course exists so far; the rest are announced, not hidden. */
const COURSES: { source: Lang; target: Lang; available: boolean }[] = [
  { source: 'es', target: 'en', available: true },
  { source: 'pl', target: 'en', available: false },
  { source: 'en', target: 'es', available: false },
  { source: 'pl', target: 'es', available: false },
  { source: 'en', target: 'pl', available: false },
  { source: 'es', target: 'pl', available: false },
]
/** The course the app opens (see DEFAULT_COURSE_SLUG). */
const CURRENT = COURSES[0]

const COURSES_FOR = { en: 'coursesForEn', es: 'coursesForEs', pl: 'coursesForPl' } as const

/**
 * Compact "ES → EN" pill that opens a sheet with the course list and the interface language,
 * like the language picker of other learning apps. Keeps long course names off the small screens.
 */
export function CourseSwitcher({ className }: { className?: string }) {
  const { uiLang, t } = useUiLang()
  const setUiLang = useSettingsStore((s) => s.setUiLang)
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  // Only courses for people who speak the chosen language are listed. When there is none yet, the
  // course that exists is offered with explanations in that language.
  const forLang = COURSES.filter((c) => c.source === uiLang)
  const playable = forLang.some((c) => c.available)

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={t('courseSheetTitle')}
        className={cn(
          'h-11 px-3.5 inline-flex items-center gap-2 rounded-full bg-white border-2 border-pb-line shadow-soft text-sm font-extrabold text-pb-dark cursor-pointer active:translate-y-0.5',
          className,
        )}
      >
        <CourseFlag source={CURRENT.source} target={CURRENT.target} size="sm" />
        <span className="uppercase ml-1">{CURRENT.target}</span>
        <FontAwesomeIcon icon={faChevronDown} className="text-pb-text-light text-xs" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={t('courseSheetTitle')}
              className="relative w-full sm:max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white border-2 border-pb-line p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 60, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-black text-pb-dark">{t('courseSheetTitle')}</h2>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={t('close')}
                  className="w-10 h-10 rounded-full flex items-center justify-center text-pb-text-light hover:bg-black/5 cursor-pointer"
                >
                  <FontAwesomeIcon icon={faXmark} />
                </button>
              </div>

              <p className="text-xs font-black uppercase tracking-widest text-pb-text-light mb-2">
                {t('courseISpeak')}
              </p>
              <div
                className="grid grid-cols-3 gap-2 mb-5"
                role="radiogroup"
                aria-label={t('courseISpeak')}
              >
                {UI_LANGS.map((code) => (
                  <button
                    key={code}
                    type="button"
                    role="radio"
                    aria-checked={uiLang === code}
                    onClick={() => setUiLang(code)}
                    className={cn(
                      'py-2.5 px-1 rounded-2xl border-2 flex flex-col items-center gap-1.5 text-sm font-black cursor-pointer transition active:scale-95',
                      uiLang === code
                        ? 'border-pb-amber bg-pb-amber/10 text-pb-dark'
                        : 'border-pb-line bg-white text-pb-text-light',
                    )}
                  >
                    <Flag lang={code} className="w-9 h-6" />
                    {UI_LANG_NAMES[code]}
                  </button>
                ))}
              </div>

              <p className="text-xs font-black uppercase tracking-widest text-pb-text-light mb-2">
                {t(COURSES_FOR[uiLang])}
              </p>
              <ul className="flex flex-col gap-2">
                {forLang.map((c) => (
                  <CourseRow
                    key={`${c.source}-${c.target}`}
                    course={c}
                    uiLang={uiLang}
                    onPick={close}
                    t={t}
                  />
                ))}
              </ul>
              {!playable && (
                <>
                  <p className="mt-4 mb-2 text-sm font-semibold text-pb-text-light">
                    {t('courseNoneForLang')}
                  </p>
                  <ul>
                    <CourseRow
                      course={CURRENT}
                      uiLang={uiLang}
                      onPick={close}
                      t={t}
                      explainedIn={uiLang}
                    />
                  </ul>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

function CourseRow({
  course,
  uiLang,
  onPick,
  t,
  explainedIn,
}: {
  course: { source: Lang; target: Lang; available: boolean }
  uiLang: string
  onPick: () => void
  t: (key: StringKey, vars?: Record<string, string | number>) => string
  /** Shown under the name when the course is offered for a language it was not written for. */
  explainedIn?: string
}) {
  const current = course.source === CURRENT.source && course.target === CURRENT.target
  return (
    <li>
      <button
        type="button"
        disabled={!course.available}
        onClick={onPick}
        className={cn(
          'w-full flex items-center gap-4 rounded-2xl border-2 px-3.5 py-3 text-left',
          course.available
            ? 'border-pb-emerald bg-emerald-50 cursor-pointer'
            : 'border-pb-line bg-white opacity-60 cursor-not-allowed',
        )}
      >
        <CourseFlag source={course.source} target={course.target} />
        <span className="flex-1 min-w-0">
          <span className="block text-base font-extrabold text-pb-dark truncate">
            {languageLabel(uiLang, course.target)}
          </span>
          <span className="block text-xs font-bold text-pb-text-light">
            {languageLabel(uiLang, course.source)} → {languageLabel(uiLang, course.target)}
            {explainedIn &&
              ` · ${t('courseExplainedIn', { lang: languageName(explainedIn, explainedIn) })}`}
          </span>
        </span>
        {course.available && current ? (
          <FontAwesomeIcon icon={faCheck} className="text-pb-emerald" />
        ) : (
          !course.available && (
            <span className="text-[11px] font-black uppercase tracking-wide text-pb-text-light">
              {t('comingSoon')}
            </span>
          )
        )}
      </button>
    </li>
  )
}
