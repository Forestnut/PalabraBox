import { useCallback, useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { motion } from 'motion/react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCheck, faCoins } from '@fortawesome/free-solid-svg-icons'
import { supabase } from '../../lib/supabase'
import { useUiLang } from '../../course/useUiLang'
import { claimQuest, fetchDailyQuests, type DailyQuest } from '../../economy/questApi'
import { Button } from '../ui/Button'
import { lessonsKey } from '../../course/plurals'

const db = supabase as unknown as SupabaseClient

/** Today's quests for a signed-in account; renders nothing until the server has answered. */
export function DailyQuests() {
  const { t, uiLang } = useUiLang()
  const [quests, setQuests] = useState<DailyQuest[] | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  const refresh = useCallback(async () => {
    const list = await fetchDailyQuests(db)
    if (list) setQuests(list)
  }, [])

  useEffect(() => {
    let alive = true
    void fetchDailyQuests(db).then((list) => {
      if (!alive) return
      if (list) setQuests(list)
      else setLoadFailed(true)
    })
    return () => {
      alive = false
    }
  }, [])

  async function claim(q: DailyQuest) {
    setBusy(q.id)
    setFailed(false)
    const res = await claimQuest(db, q.id)
    if (!res.ok && res.reason === 'failed') setFailed(true)
    await refresh()
    setBusy(null)
  }

  if (!quests && loadFailed) return null
  if (!quests) {
    return (
      <section
        aria-busy="true"
        className="w-full rounded-2xl bg-white border-2 border-pb-line shadow-glass p-4 flex flex-col gap-3"
      >
        <div className="h-5 w-32 rounded-full bg-pb-sand animate-pulse" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-10 rounded-xl bg-pb-sand/70 animate-pulse" />
        ))}
      </section>
    )
  }
  if (quests.length === 0) return null

  return (
    <section className="w-full rounded-2xl bg-white border-2 border-pb-line shadow-glass p-4 flex flex-col gap-3">
      <h2 className="text-base font-black px-1">{t('questsTitle')}</h2>
      <ul className="flex flex-col gap-3">
        {quests.map((q) => {
          const ready = q.progress >= q.target && !q.claimed
          return (
            <li key={q.id} className="flex items-center gap-3">
              <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-extrabold truncate">
                    {t(lessonsKey(uiLang, q.target), { n: q.target })}
                  </span>
                  <span className="text-xs font-bold text-pb-text-light shrink-0">
                    {q.progress}/{q.target}
                  </span>
                </div>
                <div
                  className="h-2.5 rounded-full bg-pb-sand overflow-hidden"
                  role="progressbar"
                  aria-valuenow={q.progress}
                  aria-valuemin={0}
                  aria-valuemax={q.target}
                >
                  <motion.div
                    className="h-full rounded-full bg-pb-emerald"
                    initial={{ width: 0 }}
                    animate={{ width: `${(q.progress / q.target) * 100}%` }}
                    transition={{ duration: 0.6, ease: 'easeOut' }}
                  />
                </div>
              </div>
              {q.claimed ? (
                <span
                  className="w-20 shrink-0 flex items-center justify-center gap-1.5 text-sm font-black text-pb-emerald"
                  aria-label={t('questDone')}
                >
                  <FontAwesomeIcon icon={faCheck} />
                </span>
              ) : (
                <Button
                  size="sm"
                  className="w-20 shrink-0"
                  disabled={!ready || busy !== null}
                  onClick={() => void claim(q)}
                  aria-label={ready ? t('questClaim') : undefined}
                >
                  {q.reward}
                  <FontAwesomeIcon icon={faCoins} className="ml-1.5" />
                </Button>
              )}
            </li>
          )
        })}
      </ul>
      {failed && (
        <p role="alert" className="text-sm font-bold text-pb-error">
          {t('shopFailed')}
        </p>
      )}
    </section>
  )
}
