import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { courseFor, DEFAULT_COURSE_SLUG } from '../course/courses'

/** Language codes follow the DB convention (en/es/pl). The product currently teaches English. */
export type LearningLanguage = 'en'
export type LearningLevel = 'beginner' | 'intermediate'
/** Language of the interface (ui_lang), independent of the course's source/target languages. */
export type UiLang = 'es' | 'en' | 'pl'
export const UI_LANGS: readonly UiLang[] = ['es', 'en', 'pl']

const SPANISH_ZONES =
  /^(Europe\/Madrid|Atlantic\/Canary|Africa\/Ceuta|America\/(Mexico_City|Chihuahua|Mazatlan|Hermosillo|Matamoros|Ojinaga|Bahia_Banderas|Bogota|Lima|Santiago|Argentina\/|Caracas|Guayaquil|La_Paz|Montevideo|Asuncion|Costa_Rica|Panama|Guatemala|El_Salvador|Tegucigalpa|Managua|Havana|Santo_Domingo|Monterrey|Merida|Cancun|Tijuana))/

/**
 * First guess at the interface language: Polish or Spanish (any region, e.g. es-MX) if the browser
 * lists them anywhere (a Polish phone often has "en-US" first and "pl" second), otherwise the time
 * zone decides (Poland, Spain and Latin America), and everyone else gets English.
 */
export function detectUiLang(languages?: readonly string[], timeZone?: string): UiLang {
  const list =
    languages ??
    (typeof navigator === 'undefined' ? [] : (navigator.languages ?? [navigator.language]))
  for (const tag of list) {
    const base = tag.toLowerCase().split('-')[0]
    if (base === 'pl' || base === 'es') return base
  }
  let zone = timeZone
  if (zone === undefined) {
    try {
      zone = Intl.DateTimeFormat().resolvedOptions().timeZone
    } catch {
      zone = ''
    }
  }
  if (zone === 'Europe/Warsaw') return 'pl'
  if (SPANISH_ZONES.test(zone ?? '')) return 'es'
  return 'en'
}

interface SettingsState {
  volume: {
    sound: number
    tts: number
  }
  speechSpeed: number
  uiLang: UiLang
  /** True once the person picked the language themselves, so detection never overrides it. */
  uiLangChosen: boolean
  /** The course being played (slug such as 'es-en'); see src/course/courses.ts. */
  courseSlug: string
  learningLanguage: LearningLanguage | null
  learningLevel: LearningLevel | null
  setSoundVolume: (val: number) => void
  setTtsVolume: (val: number) => void
  setSpeechSpeed: (val: number) => void
  setUiLang: (lang: UiLang) => void
  /** Switches course and the interface language with it (a course is written for its source language). */
  setCourse: (slug: string) => void
  setLearningLanguage: (lang: LearningLanguage) => void
  setLearningLevel: (level: LearningLevel) => void
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      volume: {
        sound: 1,
        tts: 1,
      },
      speechSpeed: 1,
      uiLang: detectUiLang(),
      uiLangChosen: false,
      courseSlug: DEFAULT_COURSE_SLUG,
      learningLanguage: null,
      learningLevel: null,

      setSoundVolume: (val) => set((state) => ({ volume: { ...state.volume, sound: val } })),
      setTtsVolume: (val) => set((state) => ({ volume: { ...state.volume, tts: val } })),
      setSpeechSpeed: (val) => set({ speechSpeed: val }),
      setUiLang: (lang) => set({ uiLang: lang, uiLangChosen: true }),
      setCourse: (slug) => {
        const course = courseFor(slug)
        set({ courseSlug: course.slug, uiLang: course.source, uiLangChosen: true })
      },
      setLearningLanguage: (lang) => set({ learningLanguage: lang }),
      setLearningLevel: (level) => set({ learningLevel: level }),
    }),
    {
      name: 'palabrabox-settings-storage',
      version: 4,
      migrate: (persistedState: unknown, version: number) => {
        const state = persistedState as { learningLanguage?: unknown; uiLang?: unknown } | undefined
        // v0→v1: language codes moved from full names ('english') to ISO codes ('en')
        if (state && state.learningLanguage === 'english') {
          state.learningLanguage = 'en'
        }
        // v1→v2: uiLang used to default to 'es' without being chosen. Keep an explicit 'en'/'pl' choice;
        // only the old default (indistinguishable from a deliberate 'es') is re-detected from the browser.
        if (state && version < 2 && state.uiLang !== 'en' && state.uiLang !== 'pl') {
          state.uiLang = detectUiLang()
        }
        // v2→v3: remember explicit choices. A stored 'en' was most likely just the old default, so it is
        // detected again; an explicit-looking 'pl'/'es' is kept and marked as chosen.
        if (state && version < 3) {
          const keep = state.uiLang === 'pl' || state.uiLang === 'es'
          if (!keep) state.uiLang = detectUiLang()
          ;(state as { uiLangChosen?: boolean }).uiLangChosen = keep
        }
        // v3→v4: the course used to be fixed; everyone stays on the first one.
        if (state && version < 4)
          (state as { courseSlug?: string }).courseSlug = DEFAULT_COURSE_SLUG
        return persistedState as SettingsState
      },
    },
  ),
)
