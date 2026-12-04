import { useEffect, useMemo, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCheck, faCoins, faUserShield } from '@fortawesome/free-solid-svg-icons'
import {
  type AdminUser,
  type AppRole,
  adminGrantBoxcoins,
  adminSetOutfit,
  fetchAdminUserOutfits,
} from '../../admin/adminApi'
import { OUTFITS } from '../../economy/outfits'
import { useUiLang } from '../../course/useUiLang'
import { Button } from '../ui/Button'
import { Mascot } from '../ui/Mascot'
import { cn } from '../../utils/cn'

/** Owner tools for one user: role, Boxcoins and outfits (shown as pictures). The database refuses everyone else. */
export function AdminUserDetail({
  db,
  user,
  isMe,
  onBalance,
  onRole,
}: {
  db: SupabaseClient
  user: AdminUser
  isMe: boolean
  onBalance: (userId: string, balance: number) => void
  onRole: (user: AdminUser, role: AppRole) => void
}) {
  const { t } = useUiLang()
  const id = user.id
  const [amount, setAmount] = useState('10')
  const [ownedFor, setOwnedFor] = useState<{ id: string; list: string[] | null } | null>(null)
  const [busy, setBusy] = useState(false)
  const [filter, setFilter] = useState('')
  const [notice, setNotice] = useState<{ id: string; ok: boolean; text: string } | null>(null)
  const owned = ownedFor?.id === id ? ownedFor.list : null
  const message = notice?.id === id ? notice : null

  useEffect(() => {
    let alive = true
    void fetchAdminUserOutfits(db, id).then((list) => {
      if (alive) setOwnedFor({ id, list })
    })
    return () => {
      alive = false
    }
  }, [db, id])

  const n = Number.parseInt(amount, 10)
  const valid = Number.isInteger(n) && n > 0 && n <= 100000
  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase()
    return OUTFITS.filter((o) => !q || t(o.name).toLowerCase().includes(q))
  }, [filter, t])

  async function change(sign: 1 | -1) {
    if (!valid) return
    setBusy(true)
    const balance = await adminGrantBoxcoins(db, id, sign * n)
    setBusy(false)
    if (balance === null) return setNotice({ id, ok: false, text: t('adminCoinsFailed') })
    onBalance(id, balance)
    setNotice({ id, ok: true, text: t('adminCoinsDone', { n: balance }) })
  }

  async function toggle(outfitId: string, have: boolean) {
    setBusy(true)
    const ok = await adminSetOutfit(db, id, outfitId, !have)
    setOwnedFor({ id, list: await fetchAdminUserOutfits(db, id) })
    setBusy(false)
    setNotice(ok ? null : { id, ok: false, text: t('adminOutfitFailed') })
  }

  const nextRole: AppRole = user.role === 'admin' ? 'user' : 'admin'

  return (
    <div className="rounded-2xl bg-white p-4 shadow-glass border-2 border-pb-line flex flex-col gap-5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p
            className={cn('font-black truncate', !user.displayName && 'italic text-pb-text-light')}
          >
            {user.displayName ?? t('adminNoNick')}
          </p>
          {user.email && <p className="text-sm text-pb-text-light truncate">{user.email}</p>}
        </div>
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-black',
            user.role === 'admin'
              ? 'bg-pb-amber/20 text-[#9a5b0c]'
              : 'bg-black/5 text-pb-text-light',
          )}
        >
          {user.role === 'admin' && <FontAwesomeIcon icon={faUserShield} />}
          {user.role === 'admin' ? t('adminRoleAdmin') : t('adminRoleUser')}
        </span>
        {!isMe && (
          <button
            type="button"
            onClick={() => onRole(user, nextRole)}
            className="rounded-lg border border-black/15 bg-white px-2.5 py-1 text-xs font-bold hover:bg-black/5 cursor-pointer"
          >
            {nextRole === 'admin' ? t('adminMakeAdmin') : t('adminMakeUser')}
          </button>
        )}
      </div>

      <section className="flex flex-col gap-3">
        <h3 className="text-xs font-black uppercase tracking-widest text-pb-text-light">
          {t('adminCoins')}
        </h3>
        <p className="flex items-center gap-2 text-2xl font-black text-pb-amber-ink">
          <FontAwesomeIcon icon={faCoins} />
          {user.boxcoins}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="number"
            min={1}
            max={100000}
            inputMode="numeric"
            aria-label={t('adminCoinsAmount')}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="h-10 w-28 rounded-xl border-2 border-pb-line bg-white px-3 font-bold text-pb-dark"
          />
          <Button size="sm" disabled={busy || !valid} onClick={() => void change(1)}>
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
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <h3 className="text-xs font-black uppercase tracking-widest text-pb-text-light flex-1">
            {t('adminOutfits')}
          </h3>
          <input
            type="search"
            aria-label={t('adminOutfitFilter')}
            placeholder={t('adminOutfitFilter')}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="h-9 w-40 rounded-xl border-2 border-pb-line bg-white px-3 text-sm font-semibold"
          />
        </div>
        <ul className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-80 overflow-y-auto pr-1">
          {shown.map((o) => {
            const have = owned?.includes(o.id) ?? false
            return (
              <li key={o.id}>
                <button
                  type="button"
                  disabled={busy || owned === null}
                  onClick={() => void toggle(o.id, have)}
                  aria-pressed={have}
                  className={cn(
                    'relative w-full rounded-xl border-2 p-2 flex flex-col items-center gap-1 cursor-pointer transition-colors disabled:opacity-50',
                    have
                      ? 'border-pb-emerald bg-pb-emerald/10'
                      : 'border-pb-line bg-white opacity-70 hover:opacity-100 hover:border-pb-amber/40',
                  )}
                >
                  <Mascot mood="idle" size="sm" outfits={[o.id]} />
                  <span className="text-xs font-bold leading-tight text-center">{t(o.name)}</span>
                  {have && (
                    <span className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-pb-emerald text-white text-[10px]">
                      <FontAwesomeIcon icon={faCheck} />
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      {message && (
        <p
          role={message.ok ? 'status' : 'alert'}
          className={cn('text-sm font-bold', message.ok ? 'text-emerald-700' : 'text-pb-error')}
        >
          {message.text}
        </p>
      )}
    </div>
  )
}
