import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/** Language codes follow the DB convention (en/es/pl). The product currently teaches English. */
export type LearningLanguage = 'en'
export type LearningLevel = 'beginner' | 'intermediate'
/** Language of the interface (ui_lang), independent of the course's source/target languages. */
export type UiLang = 'es' | 'en' | 'pl'
export const UI_LANGS: readonly UiLang[] = ['es', 'en', 'pl']

/**
 * First guess at the interface language from the browser: Polish and Spanish speakers (any
 * region, e.g. es-MX) get their own language, everyone else English.
 */
export function detectUiLang(languages?: readonly string[]): UiLang {
  const list =
    languages ??
    (typeof navigator === 'undefined' ? [] : (navigator.languages ?? [navigator.language]))
  for (const tag of list) {
    const base = tag.toLowerCase().split('-')[0]
    if (base === 'pl' || base === 'es' || base === 'en') return base
  }
  return 'en'
}

interface SettingsState {
  volume: {
    sound: number
    tts: number
  }
  speechSpeed: number
  uiLang: UiLang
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
      learningLanguage: null,
      learningLevel: null,

      setSoundVolume: (val) => set((state) => ({ volume: { ...state.volume, sound: val } })),
      setTtsVolume: (val) => set((state) => ({ volume: { ...state.volume, tts: val } })),
      setSpeechSpeed: (val) => set({ speechSpeed: val }),
      setUiLang: (lang) => set({ uiLang: lang }),
      setLearningLanguage: (lang) => set({ learningLanguage: lang }),
      setLearningLevel: (level) => set({ learningLevel: level }),
    }),
    {
      name: 'palabrabox-settings-storage',
      version: 2,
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
        return persistedState as SettingsState
      },
    },
  ),
)
