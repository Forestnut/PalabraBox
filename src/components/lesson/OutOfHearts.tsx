import { useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCoins, faHeart } from '@fortawesome/free-solid-svg-icons'
import type { StringKey } from '../../course/strings'
import {
  HEART_PACKS,
  HEART_PRICES,
  buyHearts,
  fetchBoxcoins,
  type HeartPack,
} from '../../economy/walletApi'
import { supabase } from '../../lib/supabase'
import { Button } from '../ui/Button'
import { Mascot } from '../ui/Mascot'
import { SpeechBubble } from '../ui/SpeechBubble'

const db = supabase as unknown as SupabaseClient

interface OutOfHeartsProps {
  /** Only people with an account earn Boxcoins, so only they can buy hearts. */
  hasAccount: boolean
  onRevive: (hearts: number) => void
  onLeave: () => void
  t: (key: StringKey, vars?: Record<string, string | number>) => string
}

/** Shown when the last heart is gone: buy one or three more with Boxcoins, or leave the lesson. */
export function OutOfHearts({ hasAccount, onRevive, onLeave, t }: OutOfHeartsProps) {
  const [balance, setBalance] = useState<number | null>(null)
  const [busy, setBusy] = useState<HeartPack | null>(null)
  const [notice, setNotice] = useState<'short' | 'failed' | null>(null)

  useEffect(() => {
    if (!hasAccount) return
    let alive = true
    void fetchBoxcoins(db).then((n) => alive && setBalance(n))
    return () => {
      alive = false
    }
  }, [hasAccount])

  async function buy(pack: HeartPack) {
    setBusy(pack)
    setNotice(null)
    const res = await buyHearts(db, pack)
    setBusy(null)
    if (res.ok) {
      setBalance(res.balance)
      onRevive(pack)
    } else {
      setNotice(res.reason)
    }
  }

  return (
    <main className="flex-1 overflow-y-auto flex flex-col items-center justify-center gap-5 px-5 py-8 text-center">
      <SpeechBubble>{t('brokeTitle')}</SpeechBubble>
      <Mascot mood="sad" size="xl" />
      <p className="max-w-sm text-sm font-semibold text-pb-text-light">{t('brokeBody')}</p>

      {hasAccount ? (
        <div className="w-full max-w-sm flex flex-col gap-3">
          {balance !== null && (
            <p className="flex items-center justify-center gap-2 text-sm font-black text-pb-amber-ink">
              <FontAwesomeIcon icon={faCoins} />
              {t('brokeBalance', { n: balance })}
            </p>
          )}
          {HEART_PACKS.map((pack) => (
            <Button
              key={pack}
              size="lg"
              disabled={busy !== null || (balance !== null && balance < HEART_PRICES[pack])}
              onClick={() => void buy(pack)}
              className="w-full justify-between"
            >
              <span className="flex items-center gap-2">
                <FontAwesomeIcon icon={faHeart} />
                {pack === 1 ? t('heartsPack1') : t('heartsPackN', { n: pack })}
              </span>
              <span className="flex items-center gap-1.5">
                {HEART_PRICES[pack]}
                <FontAwesomeIcon icon={faCoins} />
              </span>
            </Button>
          ))}
          {notice && (
            <p role="alert" className="text-sm font-bold text-pb-error">
              {t(notice === 'short' ? 'brokeShort' : 'brokeFailed')}
            </p>
          )}
        </div>
      ) : (
        <p className="max-w-sm text-sm font-bold text-pb-dark">{t('brokeGuest')}</p>
      )}

      <Button variant="ghost" onClick={onLeave}>
        {t('brokeLeave')}
      </Button>
    </main>
  )
}
