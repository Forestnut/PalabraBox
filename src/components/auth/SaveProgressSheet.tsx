import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faXmark } from '@fortawesome/free-solid-svg-icons'
import { useAuth } from '../../auth/AuthProvider'
import { isValidEmail } from '../../auth/authActions'
import { stringsFor } from '../../course/strings'
import { Button } from '../ui/Button'
import { Mascot } from '../ui/Mascot'

interface SaveProgressSheetProps {
  open: boolean
  onClose: () => void
  uiLang: string
}

type Phase = 'form' | 'sending' | 'sent'

/** Bottom sheet (dialog on large screens) that turns the guest into an account without losing progress. */
export function SaveProgressSheet({ open, onClose, uiLang }: SaveProgressSheetProps) {
  const t = stringsFor(uiLang)
  const auth = useAuth()
  const [email, setEmail] = useState('')
  const [phase, setPhase] = useState<Phase>('form')
  const [error, setError] = useState<string | null>(null)

  const isAccount = auth.status === 'account'

  async function onGoogle() {
    setError(null)
    const res = await auth.signInWithGoogle()
    if (!res.ok) setError(t('authError'))
  }

  async function onMagicLink(e: React.FormEvent) {
    e.preventDefault()
    if (!isValidEmail(email)) {
      setError(t('invalidEmail'))
      return
    }
    setError(null)
    setPhase('sending')
    const res = await auth.sendMagicLink(email)
    if (res.ok) setPhase('sent')
    else {
      setPhase('form')
      setError(t('authError'))
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t('saveProgress')}
            className="relative w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-glass"
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={onClose}
              aria-label={t('close')}
              className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center text-pb-text-light hover:bg-black/5 cursor-pointer"
            >
              <FontAwesomeIcon icon={faXmark} />
            </button>

            <div className="flex flex-col items-center gap-3 text-center">
              <Mascot mood={phase === 'sent' ? 'celebrate' : 'happy'} size="md" />
              <h2 className="text-2xl font-black text-pb-dark">{t('saveProgress')}</h2>

              {isAccount ? (
                <>
                  <p className="text-sm font-semibold text-pb-text-light">
                    {t('signedInAs', { email: auth.email ?? '' })}
                  </p>
                  <Button
                    variant="ghost"
                    className="w-full"
                    onClick={() => {
                      void auth.signOut()
                      onClose()
                    }}
                  >
                    {t('signOut')}
                  </Button>
                </>
              ) : phase === 'sent' ? (
                <p className="text-base font-bold text-pb-dark" role="status">
                  {t('checkInbox', { email: email.trim() })}
                </p>
              ) : (
                <>
                  <p className="text-sm font-semibold text-pb-text-light">{t('saveProgressWhy')}</p>
                  <Button size="lg" className="w-full" onClick={onGoogle}>
                    {t('continueGoogle')}
                  </Button>
                  <p className="text-xs font-black uppercase tracking-widest text-pb-text-light">
                    {t('orEmail')}
                  </p>
                  <form onSubmit={onMagicLink} className="w-full flex flex-col gap-3">
                    <label className="sr-only" htmlFor="save-progress-email">
                      {t('emailLabel')}
                    </label>
                    <input
                      id="save-progress-email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t('emailLabel')}
                      className="w-full rounded-2xl border-2 border-black/10 px-4 py-3 text-base font-semibold text-pb-dark outline-none focus:border-pb-amber"
                    />
                    <Button type="submit" variant="secondary" disabled={phase === 'sending'}>
                      {t('sendLink')}
                    </Button>
                  </form>
                  {error && (
                    <p className="text-sm font-bold text-red-600" role="alert">
                      {error}
                    </p>
                  )}
                </>
              )}

              {!isAccount && (
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-1 text-sm font-bold text-pb-text-light underline underline-offset-4 cursor-pointer"
                >
                  {t('continueAsGuest')}
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
