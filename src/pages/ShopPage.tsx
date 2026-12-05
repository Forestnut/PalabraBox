import { useCallback, useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCheck, faCoins } from '@fortawesome/free-solid-svg-icons'
import { PageTransition } from '../components/layout/PageTransition'
import { ScreenWrapper } from '../components/layout/ScreenWrapper'
import { BackButton } from '../components/layout/BackButton'
import { Button } from '../components/ui/Button'
import { CountUp } from '../components/ui/CountUp'
import { Mascot } from '../components/ui/Mascot'
import { useAuth } from '../auth/AuthProvider'
import { useUiLang } from '../course/useUiLang'
import { supabase } from '../lib/supabase'
import { fetchBoxcoins } from '../economy/walletApi'
import { OUTFITS, type Outfit } from '../economy/outfits'
import { buyOutfit, equipOutfit, fetchMyOutfits } from '../economy/outfitApi'
import { sortOutfits, useWardrobeStore } from '../economy/wardrobeStore'
import { cn } from '../utils/cn'

const db = supabase as unknown as SupabaseClient

type Notice = 'short' | 'failed' | 'load' | null

export default function ShopPage() {
  const { t } = useUiLang()
  const auth = useAuth()
  const account = auth.status === 'account'
  const { worn, owned } = useWardrobeStore()
  const [balance, setBalance] = useState<number | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice>(null)

  const refresh = useCallback(async () => {
    const [coins, all] = await Promise.all([fetchBoxcoins(db), fetchMyOutfits(db)])
    if (coins !== null) setBalance(coins)
    if (all) {
      useWardrobeStore.getState().setOutfits(all)
      setNotice((n) => (n === 'load' ? null : n))
    } else {
      setNotice('load')
    }
  }, [])

  useEffect(() => {
    if (!account) return
    let alive = true
    void Promise.resolve().then(() => {
      if (alive) return refresh()
    })
    return () => {
      alive = false
    }
  }, [account, refresh])

  async function buy(o: Outfit) {
    setBusy(o.id)
    setNotice(null)
    const res = await buyOutfit(db, o.id)
    if (!res.ok && res.reason === 'short') setNotice('short')
    else if (!res.ok && res.reason !== 'owned') setNotice('failed')
    // Whatever happened, the server decides what is owned and worn.
    await refresh()
    setBusy(null)
  }

  async function toggle(o: Outfit, on: boolean) {
    setBusy(o.id)
    setNotice(null)
    if (!(await equipOutfit(db, o.id, on))) setNotice('failed')
    await refresh()
    setBusy(null)
  }

  return (
    <PageTransition>
      <ScreenWrapper className="gap-5 lg:max-w-3xl">
        <header className="flex items-center gap-3">
          <BackButton fallbackUrl="/menu" />
          <h1 className="text-2xl font-black flex-1">{t('shopTitle')}</h1>
          {account && balance !== null && (
            <span
              className="flex items-center gap-2 rounded-full bg-white border-2 border-pb-line px-3 py-1.5 text-sm font-black text-pb-amber-ink"
              aria-label={t('brokeBalance', { n: balance })}
            >
              <FontAwesomeIcon icon={faCoins} />
              <CountUp value={balance} />
            </span>
          )}
        </header>

        <section className="flex flex-col items-center gap-2 text-center">
          <Mascot mood="happy" size="xl" outfits={sortOutfits(worn)} />
          <p className="text-sm font-semibold text-pb-text-light">{t('shopSubtitle')}</p>
          {!account && <p className="max-w-sm text-sm font-bold text-pb-dark">{t('shopGuest')}</p>}
          {notice && (
            <p role="alert" className="text-sm font-bold text-pb-error">
              {t(
                notice === 'short'
                  ? 'brokeShort'
                  : notice === 'load'
                    ? 'shopLoadFailed'
                    : 'shopFailed',
              )}
            </p>
          )}
        </section>

        <ul className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {OUTFITS.map((o) => {
            const have = owned.includes(o.id)
            const on = worn.includes(o.id)
            const cantAfford = balance !== null && balance < o.price
            return (
              <li
                key={o.id}
                className={cn(
                  'h-full rounded-2xl bg-white border-2 p-3 flex flex-col items-center gap-2 shadow-glass',
                  on ? 'border-pb-amber' : 'border-pb-line',
                )}
              >
                <Mascot mood="idle" size="md" outfits={[o.id]} />
                <p className="flex min-h-9 items-center text-sm font-black text-center leading-tight">
                  {t(o.name)}
                </p>
                {have ? (
                  <Button
                    size="sm"
                    variant={on ? 'ghost' : 'secondary'}
                    className="mt-auto w-full"
                    disabled={busy !== null}
                    onClick={() => void toggle(o, !on)}
                  >
                    {on && <FontAwesomeIcon icon={faCheck} className="mr-1.5" />}
                    {on ? t('shopTakeOff') : t('shopWear')}
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    className="mt-auto w-full"
                    disabled={!account || busy !== null || cantAfford}
                    onClick={() => void buy(o)}
                  >
                    {t('shopBuy')} · {o.price}
                    <FontAwesomeIcon icon={faCoins} className="ml-1.5" />
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
      </ScreenWrapper>
    </PageTransition>
  )
}
