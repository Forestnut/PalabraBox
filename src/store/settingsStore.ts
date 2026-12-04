import { create } from 'zustand'
import { persist } from 'zustand/middleware'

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
  learningLanguage: LearningLanguage | null
  learningLevel: LearningLevel | null
  setSoundVolume: (val: number) => void
  setTtsVolume: (val: number) => void
  setSpeechSpeed: (val: number) => void
  setUiLang: (lang: UiLang) => void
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
      learningLanguage: null,
      learningLevel: null,

      setSoundVolume: (val) => set((state) => ({ volume: { ...state.volume, sound: val } })),
      setTtsVolume: (val) => set((state) => ({ volume: { ...state.volume, tts: val } })),
      setSpeechSpeed: (val) => set({ speechSpeed: val }),
      setUiLang: (lang) => set({ uiLang: lang, uiLangChosen: true }),
      setLearningLanguage: (lang) => set({ learningLanguage: lang }),
      setLearningLevel: (level) => set({ learningLevel: level }),
    }),
    {
      name: 'palabrabox-settings-storage',
      version: 3,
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
        return persistedState as SettingsState
      },
    },
  ),
)
