import { useMemo } from 'react'
import { useSettingsStore, type UiLang } from '../store/settingsStore'
import { stringsFor } from './strings'

/** The interface language chosen in settings, plus a `t` bound to it. */
export function useUiLang(): { uiLang: UiLang; t: ReturnType<typeof stringsFor> } {
  const uiLang = useSettingsStore((s) => s.uiLang)
  const t = useMemo(() => stringsFor(uiLang), [uiLang])
  return { uiLang, t }
}
