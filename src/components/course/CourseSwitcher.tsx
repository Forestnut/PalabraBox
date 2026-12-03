import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowRight, faCheck, faChevronDown, faXmark } from '@fortawesome/free-solid-svg-icons'
import { useUiLang } from '../../course/useUiLang'
import { languageLabel } from '../../course/strings'
import { UI_LANGS, useSettingsStore, type UiLang } from '../../store/settingsStore'
import { cn } from '../../utils/cn'

const UI_LANG_NAMES: Record<UiLang, string> = { es: 'Español', en: 'English', pl: 'Polski' }

/** The 3x3 language matrix. Only the first course exists so far; the rest are announced, not hidden. */
const COURSES: { source: string; target: string; available: boolean }[] = [
  { source: 'es', target: 'en', available: true },
  { source: 'pl', target: 'en', available: false },
  { source: 'en', target: 'es', available: false },
  { source: 'pl', target: 'es', available: false },
  { source: 'en', target: 'pl', available: false },
  { source: 'es', target: 'pl', available: false },
]

const codeBadge =
  'inline-flex items-center justify-center rounded-md bg-pb-sand px-1.5 text-[11px] font-black uppercase tracking-wide text-pb-dark'

/**
 * Compact "ES → EN" pill that opens a sheet with the course list and the interface language,
 * like the language picker of other learning apps. Keeps long course names off the small screens.
 */
export function CourseSwitcher({ className }: { className?: string }) {
  const { uiLang, t } = useUiLang()
  const setUiLang = useSettingsStore((s) => s.setUiLang)
  const [open, setOpen] = useState(false)
  const current = COURSES[0]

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
        <span className="uppercase">{current.source}</span>
        <FontAwesomeIcon icon={faArrowRight} className="text-pb-amber-ink text-xs" />
        <span className="uppercase">{current.target}</span>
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
                {t('courseLabel')}
              </p>
              <ul className="flex flex-col gap-2 mb-5">
                {COURSES.map((c) => (
                  <li key={`${c.source}-${c.target}`}>
                    <button
                      type="button"
                      disabled={!c.available}
                      onClick={() => setOpen(false)}
                      className={cn(
                        'w-full flex items-center gap-3 rounded-2xl border-2 px-3.5 py-3 text-left',
                        c.available
                          ? 'border-pb-emerald bg-emerald-50 cursor-pointer'
                          : 'border-pb-line bg-white opacity-60 cursor-not-allowed',
                      )}
                    >
                      <span className={codeBadge}>{c.source}</span>
                      <FontAwesomeIcon icon={faArrowRight} className="text-xs text-pb-text-light" />
                      <span className={codeBadge}>{c.target}</span>
                      <span className="flex-1 min-w-0 text-sm font-extrabold text-pb-dark truncate">
                        {languageLabel(uiLang, c.source)} → {languageLabel(uiLang, c.target)}
                      </span>
                      {c.available ? (
                        <FontAwesomeIcon icon={faCheck} className="text-pb-emerald" />
                      ) : (
                        <span className="text-[11px] font-black uppercase tracking-wide text-pb-text-light">
                          {t('comingSoon')}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>

              <p className="text-xs font-black uppercase tracking-widest text-pb-text-light mb-2">
                {t('interfaceLanguage')}
              </p>
              <div
                className="grid grid-cols-3 gap-2"
                role="radiogroup"
                aria-label={t('interfaceLanguage')}
              >
                {UI_LANGS.map((code) => (
                  <button
                    key={code}
                    type="button"
                    role="radio"
                    aria-checked={uiLang === code}
                    onClick={() => setUiLang(code)}
                    className={cn(
                      'py-3 rounded-xl font-black text-sm cursor-pointer transition-all',
                      uiLang === code
                        ? 'bg-pb-amber text-white shadow-[0_3px_0_0_#ad570f]'
                        : 'bg-white text-pb-dark border-2 border-pb-line active:scale-95',
                    )}
                  >
                    {UI_LANG_NAMES[code]}
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
