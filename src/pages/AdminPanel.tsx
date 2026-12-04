import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import type { SupabaseClient } from '@supabase/supabase-js'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faArrowLeft,
  faArrowsRotate,
  faCoins,
  faMagnifyingGlass,
  faRoute,
  faShieldHalved,
  faUserShield,
} from '@fortawesome/free-solid-svg-icons'
import { type AdminUser, type AppRole, fetchAdminUsers, setUserRole } from '../admin/adminApi'
import { useAdminStatus } from '../admin/useIsAdmin'
import { useAuth } from '../auth/AuthProvider'
import { Mascot } from '../components/ui/Mascot'
import { AdminUserDetail } from '../components/admin/AdminUserDetail'
import { useUiLang } from '../course/useUiLang'
import { supabase } from '../lib/supabase'
import { cn } from '../utils/cn'

const db = supabase as unknown as SupabaseClient

function formatDate(iso: string | null, never: string, uiLang: string): string {
  if (!iso) return never
  return new Date(iso).toLocaleString(uiLang, { dateStyle: 'medium', timeStyle: 'short' })
}

/** Route /admin — the owner's control room. Grows with the app; everything here is also guarded by the database. */
export default function AdminPanel() {
  const { uiLang, t } = useUiLang()
  const navigate = useNavigate()
  const { userId } = useAuth()
  const status = useAdminStatus()
  const [input, setInput] = useState('')
  const [query, setQuery] = useState('')
  const [reloads, setReloads] = useState(0)
  const [users, setUsers] = useState<AdminUser[] | null>(null)
  const [total, setTotal] = useState(0)
  const [failed, setFailed] = useState(false)
  const [moreBusy, setMoreBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const detailRef = useRef<HTMLDivElement>(null)
  const queryRef = useRef(query)

  // Typing waits a moment before it searches, so every keystroke is not a request.
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(input.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [input])

  useEffect(() => {
    queryRef.current = query
    if (status !== 'admin') return
    let alive = true
    void fetchAdminUsers(db, query, 0).then((page) => {
      if (!alive) return
      setFailed(page === null)
      if (page) {
        setUsers(page.users)
        setTotal(page.total)
      }
    })
    return () => {
      alive = false
    }
  }, [status, query, reloads])

  if (status === 'loading') {
    return (
      <div className="h-dvh flex items-center justify-center bg-pb-bg">
        <Mascot mood="idle" size="lg" />
      </div>
    )
  }
  if (status === 'no') return <Navigate to="/menu" replace />

  const loadMore = async () => {
    if (!users) return
    setMoreBusy(true)
    const asked = query
    const page = await fetchAdminUsers(db, asked, users.length)
    setMoreBusy(false)
    if (queryRef.current !== asked) return // the search changed meanwhile: this page is stale
    if (!page) return setFailed(true)
    setUsers((list) => [...(list ?? []), ...page.users])
    setTotal(page.total)
  }

  const changeRole = async (user: AdminUser, role: AppRole) => {
    setNotice(null)
    const ok = await setUserRole(db, user.id, role)
    if (!ok) return setNotice(t('adminRoleFailed'))
    setUsers((list) => list?.map((u) => (u.id === user.id ? { ...u, role } : u)) ?? list)
  }

  const select = (id: string) => {
    setSelectedId(id)
    if (window.matchMedia('(max-width: 1023px)').matches) {
      window.setTimeout(
        () => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
        50,
      )
    }
  }

  const selected = users?.find((u) => u.id === selectedId) ?? null

  return (
    <div className="h-dvh w-full overflow-y-auto bg-pb-bg text-pb-dark">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-16">
        <header className="flex items-center gap-3 py-3">
          <button
            type="button"
            onClick={() => navigate('/menu')}
            aria-label={t('back')}
            className="w-10 h-10 rounded-full flex items-center justify-center text-pb-text-light hover:bg-black/5 cursor-pointer"
          >
            <FontAwesomeIcon icon={faArrowLeft} />
          </button>
          <h1 className="text-xl sm:text-3xl font-black leading-tight flex items-center gap-2">
            <FontAwesomeIcon icon={faShieldHalved} className="text-pb-amber-ink" />
            {t('adminPanel')}
          </h1>
        </header>

        <section aria-labelledby="admin-tools" className="mt-4">
          <h2
            id="admin-tools"
            className="text-xs font-black uppercase tracking-widest text-pb-text-light mb-2"
          >
            {t('adminTools')}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <button
              type="button"
              onClick={() => navigate('/learn')}
              className="flex items-center gap-3 rounded-2xl bg-white p-4 text-left shadow-glass border-2 border-pb-line hover:-translate-y-0.5 transition-transform cursor-pointer"
            >
              <span className="w-10 h-10 rounded-xl bg-pb-amber/15 text-pb-amber-ink flex items-center justify-center">
                <FontAwesomeIcon icon={faRoute} />
              </span>
              <span className="font-extrabold">{t('adminOpenPath')}</span>
            </button>
          </div>
        </section>

        <section aria-labelledby="admin-users" className="mt-8">
          <div className="flex items-center gap-3 mb-3">
            <h2
              id="admin-users"
              className="text-xs font-black uppercase tracking-widest text-pb-text-light"
            >
              {t('adminUsers')}
              {users ? ` · ${total}` : ''}
            </h2>
            <button
              type="button"
              onClick={() => setReloads((n) => n + 1)}
              className="ml-auto inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-bold text-pb-dark hover:bg-black/5 cursor-pointer"
            >
              <FontAwesomeIcon icon={faArrowsRotate} />
              {t('adminReload')}
            </button>
          </div>

          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-6 lg:items-start">
            <div className="flex flex-col gap-3 lg:order-1">
              <label className="relative block">
                <FontAwesomeIcon
                  icon={faMagnifyingGlass}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-pb-text-light"
                />
                <input
                  type="search"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t('adminSearch')}
                  aria-label={t('adminSearch')}
                  className="h-11 w-full rounded-xl border-2 border-pb-line bg-white pl-10 pr-3 font-semibold focus:outline-none focus:ring-2 focus:ring-pb-amber"
                />
              </label>

              {notice && (
                <p role="alert" className="text-sm font-bold text-pb-error">
                  {notice}
                </p>
              )}
              {failed && (
                <p role="alert" className="text-sm font-bold text-pb-error">
                  {t('loadError')}
                </p>
              )}
              {users && users.length === 0 && (
                <p className="text-sm text-pb-text-light">{t('adminUsersEmpty')}</p>
              )}

              {users && users.length > 0 && (
                <>
                  <ul className="flex flex-col gap-2">
                    {users.map((u) => {
                      const isMe = u.id === userId
                      const active = u.id === selectedId
                      return (
                        <li key={u.id}>
                          <button
                            type="button"
                            onClick={() => select(u.id)}
                            aria-pressed={active}
                            className={cn(
                              'w-full rounded-2xl bg-white p-3 text-left shadow-glass border-2 flex items-center gap-3 cursor-pointer transition-colors',
                              active
                                ? 'border-pb-amber'
                                : 'border-pb-line hover:border-pb-amber/40',
                            )}
                          >
                            <div className="min-w-0 flex-1">
                              <p
                                className={cn(
                                  'font-extrabold truncate',
                                  !u.displayName && 'italic text-pb-text-light',
                                )}
                              >
                                {u.displayName ?? t('adminNoNick')}
                                {isMe && (
                                  <span className="ml-2 text-xs font-black text-pb-text-light not-italic">
                                    ({t('adminYou')})
                                  </span>
                                )}
                              </p>
                              {u.email && (
                                <p className="text-sm text-pb-text-light truncate">{u.email}</p>
                              )}
                              <p className="text-xs text-pb-text-light">
                                {formatDate(u.lastSignInAt, t('adminNever'), uiLang)}
                              </p>
                            </div>
                            <div className="flex flex-col items-end gap-1 text-sm font-black">
                              <span
                                className="flex items-center gap-1.5 text-pb-amber-ink"
                                title={t('adminCoins')}
                                aria-label={`${t('adminCoins')}: ${u.boxcoins}`}
                              >
                                <FontAwesomeIcon icon={faCoins} />
                                {u.boxcoins}
                              </span>
                              {u.role === 'admin' && (
                                <span className="flex items-center gap-1 text-xs text-[#9a5b0c]">
                                  <FontAwesomeIcon icon={faUserShield} />
                                  {t('adminRoleAdmin')}
                                </span>
                              )}
                            </div>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                  <div className="flex items-center gap-3">
                    <p className="text-xs font-bold text-pb-text-light">
                      {t('adminShown', { n: users.length, total })}
                    </p>
                    {users.length < total && (
                      <button
                        type="button"
                        disabled={moreBusy}
                        onClick={() => void loadMore()}
                        className="ml-auto rounded-lg border border-black/15 bg-white px-3 py-1.5 text-xs font-bold hover:bg-black/5 disabled:opacity-40 cursor-pointer"
                      >
                        {t('adminLoadMore')}
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>

            <div ref={detailRef} className="mt-4 lg:mt-0 lg:order-2 lg:sticky lg:top-4 scroll-mt-4">
              {selected ? (
                <AdminUserDetail
                  db={db}
                  user={selected}
                  isMe={selected.id === userId}
                  onBalance={(id, boxcoins) =>
                    setUsers(
                      (list) => list?.map((u) => (u.id === id ? { ...u, boxcoins } : u)) ?? list,
                    )
                  }
                  onRole={(u, role) => void changeRole(u, role)}
                />
              ) : (
                <p className="rounded-2xl border-2 border-dashed border-pb-line p-6 text-center text-sm font-semibold text-pb-text-light">
                  {t('adminSelectUser')}
                </p>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
