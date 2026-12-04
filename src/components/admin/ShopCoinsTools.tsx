import { useCallback, useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCheck, faCoins } from '@fortawesome/free-solid-svg-icons'
import {
  type AdminUser,
  adminGrantBoxcoins,
  adminSetOutfit,
  fetchAdminUserOutfits,
} from '../../admin/adminApi'
import { OUTFITS } from '../../economy/outfits'
import { useUiLang } from '../../course/useUiLang'
import { Button } from '../ui/Button'
import { cn } from '../../utils/cn'

/** Owner tools: give or take Boxcoins and outfits for any user. The database refuses everyone else. */
export function ShopCoinsTools({
  db,
  users,
  onBalance,
}: {
  db: SupabaseClient
  users: AdminUser[]
  onBalance: (userId: string, balance: number) => void
}) {
  const { t } = useUiLang()
  const [userId, setUserId] = useState(users[0]?.id ?? '')
  const [amount, setAmount] = useState('10')
  const [ownedFor, setOwnedFor] = useState<{ id: string; list: string[] | null } | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null)
  const user = users.find((u) => u.id === userId) ?? users[0]
  const id = user?.id
  const owned = ownedFor?.id === id ? ownedFor.list : null

  const loadOutfits = useCallback(async () => {
    if (!id) return
    setOwnedFor({ id, list: await fetchAdminUserOutfits(db, id) })
  }, [db, id])

  useEffect(() => {
    let alive = true
    if (id) {
      void fetchAdminUserOutfits(db, id).then((list) => {
        if (alive) setOwnedFor({ id, list })
      })
    }
    return () => {
      alive = false
    }
  }, [db, id])

  if (!user) return null
  const n = Number.parseInt(amount, 10)
  const valid = Number.isInteger(n) && n > 0 && n <= 100000

  async function change(sign: 1 | -1) {
    if (!id || !valid) return
    setBusy(true)
    const balance = await adminGrantBoxcoins(db, id, sign * n)
    setBusy(false)
    if (balance === null) return setNotice({ ok: false, text: t('adminCoinsFailed') })
    onBalance(id, balance)
    setNotice({ ok: true, text: t('adminCoinsDone', { n: balance }) })
  }

  async function toggle(outfitId: string, have: boolean) {
    if (!id) return
    setBusy(true)
    const ok = await adminSetOutfit(db, id, outfitId, !have)
    await loadOutfits()
    setBusy(false)
    setNotice(ok ? null : { ok: false, text: t('adminOutfitFailed') })
  }

  return (
    <section aria-labelledby="admin-shop" className="mt-8">
      <h2
        id="admin-shop"
        className="text-xs font-black uppercase tracking-widest text-pb-text-light mb-2"
      >
        {t('adminShop')}
      </h2>
      <div className="rounded-2xl bg-white p-4 shadow-glass border-2 border-pb-line flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <label className="flex flex-col gap-1 text-xs font-black uppercase tracking-widest text-pb-text-light">
            {t('adminShopUser')}
            <select
              value={user.id}
              onChange={(e) => {
                setUserId(e.target.value)
                setNotice(null)
              }}
              className="h-11 rounded-xl border-2 border-pb-line bg-white px-3 text-base font-bold normal-case tracking-normal text-pb-dark"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.displayName ?? u.email ?? u.id} · {u.boxcoins}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-black uppercase tracking-widest text-pb-text-light">
            {t('adminCoinsAmount')}
            <input
              type="number"
              min={1}
              max={100000}
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="h-11 rounded-xl border-2 border-pb-line bg-white px-3 text-base font-bold normal-case tracking-normal text-pb-dark"
            />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={busy || !valid} onClick={() => void change(1)}>
            <FontAwesomeIcon icon={faCoins} className="mr-1.5" />
            {t('adminCoinsAdd')}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={busy || !valid}
            onClick={() => void change(-1)}
          >
            {t('adminCoinsTake')}
          </Button>
        </div>

        <div>
          <p className="text-xs font-black uppercase tracking-widest text-pb-text-light mb-2">
            {t('adminOutfits')}
          </p>
          <ul className="flex flex-wrap gap-2">
            {OUTFITS.map((o) => {
              const have = owned?.includes(o.id) ?? false
              return (
                <li key={o.id}>
                  <button
                    type="button"
                    disabled={busy || owned === null}
                    onClick={() => void toggle(o.id, have)}
                    aria-pressed={have}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-sm font-bold cursor-pointer disabled:opacity-50',
                      have
                        ? 'border-pb-emerald bg-pb-emerald/10 text-pb-dark'
                        : 'border-pb-line bg-white text-pb-text-light hover:border-pb-amber/40',
                    )}
                  >
                    {have && <FontAwesomeIcon icon={faCheck} className="text-pb-emerald" />}
                    {t(o.name)}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>

        {notice && (
          <p
            role={notice.ok ? 'status' : 'alert'}
            className={cn('text-sm font-bold', notice.ok ? 'text-emerald-700' : 'text-pb-error')}
          >
            {notice.text}
          </p>
        )}
      </div>
    </section>
  )
}
