import { useCallback, useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faBookOpen,
  faFire,
  faGift,
  faMedal,
  faUserGroup,
  faUserPlus,
} from '@fortawesome/free-solid-svg-icons'
import { PageTransition } from '../components/layout/PageTransition'
import { ScreenWrapper } from '../components/layout/ScreenWrapper'
import { BackButton } from '../components/layout/BackButton'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Mascot } from '../components/ui/Mascot'
import { SaveProgressSheet } from '../components/auth/SaveProgressSheet'
import { useAuth } from '../auth/AuthProvider'
import { useUiLang } from '../course/useUiLang'
import type { StringKey } from '../course/strings'
import { supabase } from '../lib/supabase'
import {
  fetchFriendCode,
  fetchFriends,
  fetchNewGifts,
  fetchWeeklyRanking,
  removeFriend,
  respondFriendRequest,
  sendFriendRequest,
  sendGift,
  type Friend,
  type RankingRow,
  type FriendsError,
} from '../economy/friendsApi'
import { sortOutfits } from '../economy/wardrobeStore'

const db = supabase as unknown as SupabaseClient

const ERROR_TEXT: Record<FriendsError, StringKey> = {
  unknown_code: 'friendsUnknownCode',
  self: 'friendsSelf',
  connected: 'friendsConnected',
  too_many: 'friendsTooMany',
  failed: 'friendsFailed',
}

function Stat({
  icon,
  tint,
  label,
  value,
}: {
  icon: IconDefinition
  tint: string
  label: string
  value: number
}) {
  return (
    <span className="flex items-center gap-1.5" title={label} aria-label={`${label}: ${value}`}>
      <FontAwesomeIcon icon={icon} className={tint} />
      {value}
    </span>
  )
}

type Notice = { ok: boolean; text: StringKey } | null

export default function FriendsPage() {
  const { t, uiLang } = useUiLang()
  const auth = useAuth()
  const account = auth.status === 'account'
  const [friends, setFriends] = useState<Friend[]>([])
  const [code, setCode] = useState<string | null>(null)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [gifts, setGifts] = useState<string[]>([])
  const [ranking, setRanking] = useState<RankingRow[]>([])

  const refresh = useCallback(async () => {
    const list = await fetchFriends(db)
    if (list) setFriends(list)
  }, [])

  useEffect(() => {
    if (!account) return
    let alive = true
    void Promise.all([
      fetchFriendCode(db),
      fetchFriends(db),
      fetchNewGifts(db),
      fetchWeeklyRanking(db),
    ]).then(([c, list, got, board]) => {
      if (!alive) return
      if (c) setCode(c)
      if (list) setFriends(list)
      if (board) setRanking(board)
      setGifts(got.map((g) => t('giftReceived', { name: g.from ?? t('friendsAnon'), n: g.amount })))
    })
    return () => {
      alive = false
    }
  }, [account, t])

  async function add(e: React.FormEvent) {
    e.preventDefault()
    if (!input.trim()) return
    setBusy(true)
    const res = await sendFriendRequest(db, input)
    if (res.ok) {
      setInput('')
      setNotice({ ok: true, text: 'friendsSent' })
      await refresh()
    } else {
      setNotice({ ok: false, text: ERROR_TEXT[res.reason] })
    }
    setBusy(false)
  }

  async function act(fn: () => Promise<{ ok: boolean }>) {
    setBusy(true)
    const res = await fn()
    setNotice(res.ok ? null : { ok: false, text: 'friendsFailed' })
    await refresh()
    setBusy(false)
  }

  async function gift(f: Friend) {
    setBusy(true)
    const res = await sendGift(db, f.id)
    if (res.ok) setNotice({ ok: true, text: 'friendsGiftSent' })
    else if (res.reason === 'short') setNotice({ ok: false, text: 'friendsGiftShort' })
    else if (res.reason === 'failed') setNotice({ ok: false, text: 'friendsFailed' })
    await refresh()
    setBusy(false)
  }

  async function copy() {
    if (!code) return
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // clipboard blocked: the code is on screen to read out
    }
  }

  const incoming = friends.filter((f) => f.relation === 'incoming')
  const rest = friends.filter((f) => f.relation !== 'incoming')
  const nameOf = (f: Friend) => f.name ?? t('friendsAnon')

  return (
    <PageTransition className="bg-pb-bg">
      <ScreenWrapper className="gap-5 pb-12 lg:max-w-3xl">
        <header className="flex items-center gap-3">
          <BackButton fallbackUrl="/profile" />
          <h1 className="text-2xl font-black flex-1">{t('friendsTitle')}</h1>
        </header>

        {!account ? (
          <Card className="flex flex-col items-center gap-4 text-center">
            <Mascot mood="happy" size="lg" />
            <p className="text-sm font-semibold text-pb-text-light">
              {auth.status === 'loading' ? t('loading') : t('friendsGuest')}
            </p>
            {auth.status === 'guest' && (
              <Button onClick={() => setSheetOpen(true)}>{t('saveProgress')}</Button>
            )}
          </Card>
        ) : (
          <>
            {gifts.map((g) => (
              <p
                key={g}
                role="status"
                className="rounded-2xl bg-amber-50 border-2 border-amber-200 px-4 py-3 text-sm font-extrabold text-pb-dark flex items-center gap-2"
              >
                <FontAwesomeIcon icon={faGift} className="text-pb-amber-ink" />
                {g}
              </p>
            ))}
            <Card className="flex flex-col gap-3">
              <p className="text-xs font-bold uppercase tracking-wider text-pb-text-light">
                {t('friendsMyCode')}
              </p>
              <div className="flex items-center gap-3">
                <span className="flex-1 text-2xl font-black tracking-[0.25em] tabular-nums">
                  {code ?? '········'}
                </span>
                <Button size="sm" variant="ghost" onClick={() => void copy()} disabled={!code}>
                  {copied ? t('friendsCopied') : t('friendsCopy')}
                </Button>
              </div>
              <form onSubmit={add} className="flex flex-col gap-2">
                <label
                  className="text-xs font-bold uppercase tracking-wider text-pb-text-light"
                  htmlFor="friend-code"
                >
                  {t('friendsAddLabel')}
                </label>
                <div className="flex gap-2">
                  <input
                    id="friend-code"
                    value={input}
                    onChange={(e) => setInput(e.target.value.toUpperCase())}
                    maxLength={8}
                    autoComplete="off"
                    autoCapitalize="characters"
                    className="h-12 min-w-0 flex-1 rounded-xl bg-white px-4 text-base font-bold tracking-widest border-2 border-pb-line focus:outline-none focus:ring-2 focus:ring-pb-amber"
                  />
                  <Button type="submit" disabled={busy || input.trim().length === 0}>
                    <FontAwesomeIcon icon={faUserPlus} className="mr-2" />
                    {t('friendsAdd')}
                  </Button>
                </div>
              </form>
              {notice && (
                <p
                  role={notice.ok ? 'status' : 'alert'}
                  className={
                    notice.ok
                      ? 'text-sm font-bold text-emerald-700'
                      : 'text-sm font-bold text-pb-error'
                  }
                >
                  {t(notice.text)}
                </p>
              )}
            </Card>

            {incoming.length > 0 && (
              <section className="flex flex-col gap-3">
                <h2 className="text-sm font-bold uppercase tracking-wider text-pb-text-light">
                  {t('friendsRequests')}
                </h2>
                {incoming.map((f) => (
                  <Card key={f.id} className="flex items-center gap-3">
                    <span className="flex-1 min-w-0 truncate font-extrabold">{nameOf(f)}</span>
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() => void act(() => respondFriendRequest(db, f.id, true))}
                    >
                      {t('friendsAccept')}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => void act(() => respondFriendRequest(db, f.id, false))}
                    >
                      {t('friendsDecline')}
                    </Button>
                  </Card>
                ))}
              </section>
            )}

            {ranking.length > 1 && (
              <section className="flex flex-col gap-3">
                <h2 className="text-sm font-bold uppercase tracking-wider text-pb-text-light">
                  {t('rankingTitle')}
                </h2>
                <Card className="flex flex-col gap-1 !p-2">
                  <ol>
                    {ranking.map((r, i) => (
                      <li
                        key={r.id}
                        className={`flex items-center gap-3 rounded-xl px-2 py-1.5 ${r.isMe ? 'bg-amber-50' : ''}`}
                      >
                        <span className="w-6 text-center font-black text-pb-text-light">
                          {i < 3 && r.lessons > 0 ? (
                            <FontAwesomeIcon
                              icon={faMedal}
                              className={['text-amber-500', 'text-slate-400', 'text-orange-700'][i]}
                              aria-label={String(i + 1)}
                            />
                          ) : (
                            i + 1
                          )}
                        </span>
                        <Mascot mood="idle" size="sm" outfits={sortOutfits(r.outfits)} />
                        <span className="flex-1 min-w-0 truncate font-extrabold">
                          {r.name ?? t('friendsAnon')}
                        </span>
                        <span className="text-sm font-bold text-pb-text-light">
                          {t('rankingLessons', { n: r.lessons })}
                        </span>
                      </li>
                    ))}
                  </ol>
                </Card>
              </section>
            )}

            <section className="flex flex-col gap-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-pb-text-light">
                {t('friendsList')}
              </h2>
              {rest.length === 0 ? (
                <p className="text-sm font-semibold text-pb-text-light">{t('friendsEmpty')}</p>
              ) : (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {rest.map((f) => (
                    <li key={f.id}>
                      <Card className="flex flex-col gap-3">
                        <div className="flex items-center gap-3">
                          <Mascot mood="idle" size="sm" outfits={sortOutfits(f.outfits)} />
                          <div className="flex-1 min-w-0 leading-tight">
                            <p className="truncate font-extrabold">{nameOf(f)}</p>
                            {f.relation === 'friend' ? (
                              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-bold text-pb-text-light">
                                <Stat
                                  icon={faFire}
                                  tint="text-pb-amber-ink"
                                  label={t('profileStatStreak')}
                                  value={f.streak}
                                />
                                <Stat
                                  icon={faBookOpen}
                                  tint="text-pb-emerald"
                                  label={t('profileStatLessons')}
                                  value={f.lessons}
                                />
                                <Stat
                                  icon={faMedal}
                                  tint="text-amber-500"
                                  label={t('profileStatStamps')}
                                  value={f.gold}
                                />
                                {f.sharedStreak > 0 && (
                                  <Stat
                                    icon={faUserGroup}
                                    tint="text-pb-amber-ink"
                                    label={t('friendsTogether')}
                                    value={f.sharedStreak}
                                  />
                                )}
                              </p>
                            ) : (
                              <p className="mt-1 text-sm font-semibold text-pb-text-light">
                                {t('friendsWaiting')}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          {f.relation === 'friend' && (
                            <Button
                              size="sm"
                              className="flex-1"
                              disabled={busy || f.giftedToday}
                              onClick={() => void gift(f)}
                            >
                              <FontAwesomeIcon icon={faGift} className="mr-1.5" />
                              {f.giftedToday ? t('friendsGifted') : t('friendsGift')}
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busy}
                            onClick={() => void act(() => removeFriend(db, f.id))}
                          >
                            {t('friendsRemove')}
                          </Button>
                        </div>
                      </Card>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
        <SaveProgressSheet open={sheetOpen} onClose={() => setSheetOpen(false)} uiLang={uiLang} />
      </ScreenWrapper>
    </PageTransition>
  )
}
