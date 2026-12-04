import { useCallback, useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import type { SupabaseClient } from '@supabase/supabase-js'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faArrowLeft,
  faArrowsRotate,
  faRoute,
  faShieldHalved,
  faUserShield,
} from '@fortawesome/free-solid-svg-icons'
import { type AdminUser, type AppRole, fetchAdminUsers, setUserRole } from '../admin/adminApi'
import { useAdminStatus } from '../admin/useIsAdmin'
import { useAuth } from '../auth/AuthProvider'
import { Mascot } from '../components/ui/Mascot'
import { ShopCoinsTools } from '../components/admin/ShopCoinsTools'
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
  const [users, setUsers] = useState<AdminUser[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(() => {
    void fetchAdminUsers(db).then((list) => {
      setFailed(list === null)
      if (list) setUsers(list)
    })
  }, [])

  useEffect(() => {
    if (status === 'admin') load()
  }, [status, load])

  if (status === 'loading') {
    return (
      <div className="h-dvh flex items-center justify-center bg-pb-bg">
        <Mascot mood="idle" size="lg" />
      </div>
    )
  }
  if (status === 'no') return <Navigate to="/menu" replace />

  const changeRole = async (user: AdminUser, role: AppRole) => {
    setBusyId(user.id)
    setNotice(null)
    const ok = await setUserRole(db, user.id, role)
    setBusyId(null)
    if (!ok) return setNotice(t('adminRoleFailed'))
    setUsers((list) => list?.map((u) => (u.id === user.id ? { ...u, role } : u)) ?? list)
  }

  return (
    <div className="h-dvh w-full overflow-y-auto bg-pb-bg text-pb-dark">
      <div className="max-w-5xl mx-auto px-4 sm:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-16">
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

        {users && users.length > 0 && (
          <ShopCoinsTools
            db={db}
            users={users}
            onBalance={(id, boxcoins) =>
              setUsers((list) => list?.map((u) => (u.id === id ? { ...u, boxcoins } : u)) ?? list)
            }
          />
        )}

        <section aria-labelledby="admin-users" className="mt-8">
          <div className="flex items-center gap-3 mb-2">
            <h2
              id="admin-users"
              className="text-xs font-black uppercase tracking-widest text-pb-text-light"
            >
              {t('adminUsers')}
              {users ? ` · ${users.length}` : ''}
            </h2>
            <button
              type="button"
              onClick={load}
              className="ml-auto inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-bold text-pb-dark hover:bg-black/5 cursor-pointer"
            >
              <FontAwesomeIcon icon={faArrowsRotate} />
              {t('adminReload')}
            </button>
          </div>

          {notice && (
            <p role="alert" className="mb-2 text-sm font-bold text-pb-error">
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
              <div
                aria-hidden
                className="hidden md:grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] gap-3 px-4 pb-1 text-xs font-black uppercase tracking-widest text-pb-text-light"
              >
                <span>{t('adminColUser')}</span>
                <span>{t('adminColProgress')}</span>
                <span>{t('adminColLastSeen')}</span>
                <span className="text-right">{t('adminColRole')}</span>
              </div>
              <ul className="flex flex-col gap-3">
                {users.map((u) => {
                  const isMe = u.id === userId
                  const next: AppRole = u.role === 'admin' ? 'user' : 'admin'
                  return (
                    <li
                      key={u.id}
                      className="rounded-2xl bg-white p-4 shadow-glass border-2 border-pb-line grid gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] md:items-center"
                    >
                      <div className="min-w-0">
                        <p className="font-extrabold truncate">
                          {u.displayName ?? u.email ?? u.id}
                          {isMe && (
                            <span className="ml-2 text-xs font-black text-pb-text-light">
                              ({t('adminYou')})
                            </span>
                          )}
                        </p>
                        {u.displayName && u.email && (
                          <p className="text-sm text-pb-text-light truncate">{u.email}</p>
                        )}
                        <p className="text-xs text-pb-text-light">{u.providers || '—'}</p>
                      </div>
                      <div className="text-sm">
                        <p className="text-xs font-black uppercase tracking-widest text-pb-text-light md:hidden">
                          {t('adminColProgress')}
                        </p>
                        <p className="font-bold">
                          {u.lessonsDone} · {u.boxcoins}
                        </p>
                      </div>
                      <div className="text-sm">
                        <p className="text-xs font-black uppercase tracking-widest text-pb-text-light md:hidden">
                          {t('adminColLastSeen')}
                        </p>
                        <p className="font-semibold">
                          {formatDate(u.lastSignInAt, t('adminNever'), uiLang)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 md:justify-end">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-black',
                            u.role === 'admin'
                              ? 'bg-pb-amber/20 text-[#9a5b0c]'
                              : 'bg-black/5 text-pb-text-light',
                          )}
                        >
                          {u.role === 'admin' && <FontAwesomeIcon icon={faUserShield} />}
                          {u.role === 'admin' ? t('adminRoleAdmin') : t('adminRoleUser')}
                        </span>
                        {!isMe && (
                          <button
                            type="button"
                            disabled={busyId === u.id}
                            onClick={() => void changeRole(u, next)}
                            className="rounded-lg border border-black/15 bg-white px-2.5 py-1 text-xs font-bold hover:bg-black/5 disabled:opacity-40 cursor-pointer"
                          >
                            {next === 'admin' ? t('adminMakeAdmin') : t('adminMakeUser')}
                          </button>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
