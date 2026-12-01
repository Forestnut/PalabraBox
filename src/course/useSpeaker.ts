import { useCallback } from 'react'
import { speak } from '../speak'
import type { LangCode } from '../speak'
import { useSettingsStore } from '../store/settingsStore'
import { speakableText, type Speakable } from './exercises'

/** Plays course text with the learner's TTS volume and speed; `slow` for the turtle button. */
export function useSpeaker() {
  const volume = useSettingsStore((s) => s.volume.tts)
  const rate = useSettingsStore((s) => s.speechSpeed)
  return useCallback(
    (s: Speakable | null, slow = false) => {
      if (!s) return
      speak(speakableText(s.text), {
        defaultLang: s.lang as LangCode,
        volume,
        rate: slow ? rate * 0.6 : rate,
      }).catch(() => undefined)
    },
    [volume, rate],
  )
}
