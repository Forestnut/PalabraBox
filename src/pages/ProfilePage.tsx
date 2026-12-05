import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { SupabaseClient } from '@supabase/supabase-js'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCoins, faFire, faGear, faMedal, faBookOpen } from '@fortawesome/free-solid-svg-icons'
import { PageTransition } from '../components/layout/PageTransition'
import { ScreenWrapper } from '../components/layout/ScreenWrapper'
import { BackButton } from '../components/layout/BackButton'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { CountUp } from '../components/ui/CountUp'
import { Mascot } from '../components/ui/Mascot'
import { SaveProgressSheet } from '../components/auth/SaveProgressSheet'
import { useAuth } from '../auth/AuthProvider'
import { supabase } from '../lib/supabase'
import { useUiLang } from '../course/useUiLang'
import { fetchBoxcoins } from '../economy/walletApi'
import { sortOutfits, useWardrobeStore } from '../economy/wardrobeStore'
import { useCourseProgressStore } from '../store/courseProgressStore'
import { useProgressStore } from '../store/progressStore'
import { countStamps, greetingName } from '../profile/profileStats'
import {
  MAX_DAILY_GOAL,
  MAX_NAME_LENGTH,
  MIN_DAILY_GOAL,
  deleteMyAccount,
  exportMyData,
  fetchProfile,
  updateProfile,
} from '../profile/profileApi'

const db = supabase as unknown as SupabaseClient

type Notice = { kind: 'ok' | 'error'; text: string } | null

export default function ProfilePage() {
  const { uiLang, t } = useUiLang()
  const auth = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [goal, setGoal] = useState(1)
  const [loaded, setLoaded] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [coins, setCoins] = useState<number | null>(null)
  const worn = useWardrobeStore((st) => st.worn)
  const lessons = useCourseProgressStore((st) => st.lessons)
  const streakDays = useProgressStore((st) => st.streakDays)
  const stamps = countStamps(lessons)
  const lessonCount = Object.keys(lessons).length
  const hello = greetingName(name, auth.email)

  useEffect(() => {
    if (auth.status !== 'account') return
    let alive = true
    void fetchProfile(db).then((p) => {
      if (!alive) return
      if (p) {
        setName(p.displayName ?? '')
        setGoal(p.dailyGoal)
        setLoadFailed(false)
        setLoaded(true)
      } else {
        // Never let the defaults overwrite a profile we could not read.
        setLoadFailed(true)
      }
    })
    return () => {
      alive = false
    }
  }, [auth.status, reloadKey])

  useEffect(() => {
    if (auth.status !== 'account') return
    let alive = true
    void fetchBoxcoins(db).then((n) => alive && setCoins(n))
    return () => {
      alive = false
    }
  }, [auth.status])

  async function onSave(e: React.FormEvent) {
    e.preventDefault()
    if (!auth.userId) return
    setBusy(true)
    const res = await updateProfile(db, auth.userId, { displayName: name, dailyGoal: goal })
    setBusy(false)
    setNotice(
      res.ok
        ? { kind: 'ok', text: t('profileSaved') }
        : { kind: 'error', text: t('profileSaveError') },
    )
  }

  async function onExport() {
    setBusy(true)
    const data = await exportMyData(db)
    setBusy(false)
    if (!data) {
      setNotice({ kind: 'error', text: t('profileExportError') })
      return
    }
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    )
    const a = document.createElement('a')
    a.href = url
    a.download = 'palabrabox-data.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  async function onDelete() {
    setBusy(true)
    const res = await deleteMyAccount(db)
    if (!res.ok) {
      setBusy(false)
      setNotice({ kind: 'error', text: t('profileDeleteError') })
      return
    }
    await auth.signOut()
    navigate('/menu', { replace: true })
  }

  return (
    <PageTransition className="bg-pb-bg">
      <ScreenWrapper className="flex flex-col gap-5 py-6 pb-12 max-w-xl">
        <div className="flex items-center gap-4">
          <BackButton fallbackUrl="/menu" />
          <h1 className="text-2xl font-black text-pb-dark tracking-tight">{t('profile')}</h1>
          <button
            type="button"
            onClick={() => navigate('/settings')}
            aria-label={t('settingsOpen')}
            className="ml-auto w-11 h-11 flex items-center justify-center rounded-full bg-white border-2 border-pb-line shadow-soft text-pb-text-light cursor-pointer active:translate-y-0.5"
          >
            <FontAwesomeIcon icon={faGear} />
          </button>
        </div>

        {auth.status !== 'account' ? (
          <Card className="flex flex-col items-center gap-4 text-center">
            <Mascot mood="happy" size="lg" />
            <p className="text-sm font-semibold text-pb-text-light">
              {auth.status === 'loading' ? t('loading') : t('profileGuest')}
            </p>
            {auth.status === 'guest' && (
              <Button onClick={() => setSheetOpen(true)}>{t('saveProgress')}</Button>
            )}
          </Card>
        ) : (
          <>
            <Card className="flex flex-col items-center gap-4 text-center">
              <Mascot mood="happy" size="xl" outfits={sortOutfits(worn)} />
              {hello && (
                <p className="text-xl font-black text-pb-dark">
                  {t('profileHello', { name: hello })}
                </p>
              )}
              <dl className="grid w-full grid-cols-2 gap-3 text-left">
                {[
                  {
                    icon: faFire,
                    label: t('profileStatStreak'),
                    value: <CountUp value={streakDays} />,
                    tint: 'text-pb-amber-ink',
                    tile: 'bg-orange-50 border-orange-200 shadow-[0_3px_0_0_#fed7aa]',
                  },
                  {
                    icon: faBookOpen,
                    label: t('profileStatLessons'),
                    value: <CountUp value={lessonCount} />,
                    tint: 'text-pb-emerald',
                    tile: 'bg-emerald-50 border-emerald-200 shadow-[0_3px_0_0_#a7f3d0]',
                  },
                  {
                    icon: faCoins,
                    label: t('profileStatCoins'),
                    value: coins === null ? '–' : <CountUp value={coins} />,
                    tint: 'text-pb-amber-ink',
                    tile: 'bg-amber-50 border-amber-200 shadow-[0_3px_0_0_#fde68a]',
                  },
                  {
                    icon: faMedal,
                    label: t('profileStatStamps'),
                    value: `${stamps.gold} / ${stamps.silver} / ${stamps.bronze}`,
                    tint: 'text-amber-500',
                    tile: 'bg-sky-50 border-sky-200 shadow-[0_3px_0_0_#bae6fd]',
                  },
                ].map((x) => (
                  <div
                    key={x.label}
                    className={`rounded-xl border-2 px-3 py-2.5 flex items-center gap-3 ${x.tile}`}
                  >
                    <FontAwesomeIcon icon={x.icon} className={`text-xl ${x.tint}`} />
                    <div className="leading-tight min-w-0">
                      <dt className="text-[11px] font-bold uppercase tracking-wider text-pb-text-light">
                        {x.label}
                      </dt>
                      <dd className="text-lg font-black tabular-nums truncate">{x.value}</dd>
                    </div>
                  </div>
                ))}
              </dl>
              <div className="flex flex-wrap justify-center gap-3">
                <Button variant="ghost" onClick={() => navigate('/shop')}>
                  {t('profileToShop')}
                </Button>
                <Button variant="ghost" onClick={() => navigate('/friends')}>
                  {t('profileFriends')}
                </Button>
              </div>
            </Card>

            <Card className="flex flex-col gap-1">
              <p className="text-xs font-bold uppercase tracking-wider text-pb-text-light">
                {t('signedInAs', { email: '' }).trim()}
              </p>
              <p className="text-base font-extrabold text-pb-dark break-all">{auth.email}</p>
            </Card>

            {loadFailed && (
              <Card className="flex flex-col gap-3">
                <p role="alert" className="text-sm font-bold text-pb-error">
                  {t('loadError')}
                </p>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setLoadFailed(false)
                    setReloadKey((k) => k + 1)
                  }}
                >
                  {t('retry')}
                </Button>
              </Card>
            )}

            <form onSubmit={onSave} className="flex flex-col gap-4">
              <Card className="flex flex-col gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-pb-text-light">
                    {t('profileName')}
                  </span>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={MAX_NAME_LENGTH}
                    placeholder={t('profileNamePlaceholder')}
                    disabled={!loaded}
                    className="h-12 rounded-xl bg-white px-4 text-base font-semibold border-2 border-pb-line focus:outline-none focus:ring-2 focus:ring-pb-amber"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="flex justify-between text-xs font-bold uppercase tracking-wider text-pb-text-light">
                    {t('profileGoal')}
                    <span className="text-pb-amber-ink tabular-nums">{goal}</span>
                  </span>
                  <input
                    type="range"
                    min={MIN_DAILY_GOAL}
                    max={MAX_DAILY_GOAL}
                    step={1}
                    value={goal}
                    disabled={!loaded}
                    onChange={(e) => setGoal(Number(e.target.value))}
                  />
                </label>
                <Button type="submit" disabled={busy || !loaded}>
                  {t('profileSave')}
                </Button>
                {notice && (
                  <p
                    role="status"
                    className={
                      notice.kind === 'ok'
                        ? 'text-sm font-bold text-emerald-700'
                        : 'text-sm font-bold text-pb-error'
                    }
                  >
                    {notice.text}
                  </p>
                )}
              </Card>
            </form>

            <Card className="flex flex-col gap-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-pb-text-light">
                {t('profileData')}
              </h2>
              <Button variant="ghost" onClick={onExport} disabled={busy}>
                {t('profileExport')}
              </Button>
              {confirmDelete ? (
                <div className="flex flex-col gap-3 rounded-xl bg-red-50 p-4 ring-1 ring-red-200">
                  <p className="text-sm font-semibold text-red-800">{t('profileDeleteWarn')}</p>
                  <div className="flex gap-3">
                    <Button variant="ghost" onClick={() => setConfirmDelete(false)} disabled={busy}>
                      {t('cancel')}
                    </Button>
                    <Button variant="danger" onClick={onDelete} disabled={busy}>
                      {t('profileDeleteConfirm')}
                    </Button>
                  </div>
                </div>
              ) : (
                <Button variant="ghost" onClick={() => setConfirmDelete(true)} disabled={busy}>
                  {t('profileDelete')}
                </Button>
              )}
            </Card>

            <Button
              variant="ghost"
              onClick={async () => {
                await auth.signOut()
                navigate('/menu', { replace: true })
              }}
            >
              {t('signOut')}
            </Button>
          </>
        )}
        <SaveProgressSheet open={sheetOpen} onClose={() => setSheetOpen(false)} uiLang={uiLang} />
      </ScreenWrapper>
    </PageTransition>
  )
}
