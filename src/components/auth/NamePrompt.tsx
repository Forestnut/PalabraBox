import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useAuth } from '../../auth/AuthProvider'
import { useUiLang } from '../../course/useUiLang'
import { supabase } from '../../lib/supabase'
import {
  cleanDisplayName,
  fetchProfile,
  MAX_NAME_LENGTH,
  updateProfile,
} from '../../profile/profileApi'
import { Button } from '../ui/Button'
import { Mascot } from '../ui/Mascot'

const db = supabase as unknown as SupabaseClient

/**
 * Asks a signed-in person, once, what Boxik should call them. It stays until they answer, so everyone has a
 * name; the profile page can change it any time. Reports the name (known or just chosen) to its parent.
 */
export function NamePrompt({ onName }: { onName?: (name: string) => void }) {
  const { t } = useUiLang()
  const auth = useAuth()
  const account = auth.status === 'account'
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const userId = auth.userId

  useEffect(() => {
    if (!account) return
    let alive = true
    let timer: number | undefined
    const look = (attempt: number) => {
      void fetchProfile(db).then((p) => {
        if (!alive) return
        if (!p) {
          // A failed read is retried a couple of times so a blip does not skip the question.
          if (attempt < 3) timer = window.setTimeout(() => look(attempt + 1), 2000 * attempt)
          return
        }
        if (p.displayName) onName?.(p.displayName)
        else setOpen(true)
      })
    }
    look(1)
    return () => {
      alive = false
      window.clearTimeout(timer)
      setOpen(false) // the account went away: never leave the dialog behind
    }
  }, [account, onName])

  const cleaned = cleanDisplayName(name)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!cleaned || !userId) return
    setBusy(true)
    setFailed(false)
    const res = await updateProfile(db, userId, { displayName: cleaned })
    setBusy(false)
    if (!res.ok) return setFailed(true)
    onName?.(cleaned)
    setOpen(false)
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.form
            role="dialog"
            aria-modal="true"
            aria-labelledby="name-prompt-title"
            onSubmit={save}
            initial={{ opacity: 0, y: 24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="w-full max-w-sm rounded-3xl bg-white border-2 border-pb-line shadow-glass p-6 flex flex-col items-center gap-4 text-center"
          >
            <Mascot mood="happy" size="lg" />
            <h2 id="name-prompt-title" className="text-xl font-black">
              {t('namePromptTitle')}
            </h2>
            <p className="text-sm font-semibold text-pb-text-light">{t('namePromptBody')}</p>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={MAX_NAME_LENGTH}
              autoComplete="nickname"
              aria-label={t('profileName')}
              placeholder={t('profileNamePlaceholder')}
              className="h-12 w-full rounded-xl bg-white px-4 text-base font-semibold border-2 border-pb-line focus:outline-none focus:ring-2 focus:ring-pb-amber"
            />
            {failed && (
              <p role="alert" className="text-sm font-bold text-pb-error">
                {t('namePromptError')}
              </p>
            )}
            <Button type="submit" size="lg" className="w-full" disabled={busy || !cleaned}>
              {t('namePromptSave')}
            </Button>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
