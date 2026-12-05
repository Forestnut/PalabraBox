import { useEffect } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { syncMistakes } from '../course/mistakesSync'
import { useMistakesStore } from '../store/mistakesStore'
import { useAuth } from './AuthProvider'

const PUSH_DELAY_MS = 4000
const MAX_CLEARS_PER_CALL = 400

/** For a signed-in account: pulls its mistakes on start and when back online, pushes a few seconds after a change. */
export function useMistakesSync() {
  const { status, userId } = useAuth()
  useEffect(() => {
    if (status !== 'account' || !userId) return
    const db = supabase as unknown as SupabaseClient
    let alive = true
    let timer: ReturnType<typeof setTimeout> | undefined
    let running = false
    let applying = false
    let again = false

    const run = async () => {
      if (running) return
      running = true
      try {
        const { missed, pendingClear } = useMistakesStore.getState()
        // The server takes a limited batch; the rest goes in the next round
        const batch = Object.fromEntries(Object.entries(pendingClear).slice(0, MAX_CLEARS_PER_CALL))
        const remote = await syncMistakes(db, missed, batch)
        if (!alive || !remote) return
        applying = true
        useMistakesStore.getState().applySync(remote, missed, batch)
        applying = false
        if (Object.keys(pendingClear).length > MAX_CLEARS_PER_CALL) again = true
      } finally {
        running = false
        if (again && alive) {
          again = false
          void run()
        }
      }
    }
    const schedule = () => {
      clearTimeout(timer)
      timer = setTimeout(() => void run(), PUSH_DELAY_MS)
    }

    void run()
    const unsubscribe = useMistakesStore.subscribe((s, prev) => {
      if (applying) return
      if (s.missed !== prev.missed || s.pendingClear !== prev.pendingClear) schedule()
    })
    const online = () => void run()
    window.addEventListener('online', online)
    return () => {
      alive = false
      clearTimeout(timer)
      unsubscribe()
      window.removeEventListener('online', online)
    }
  }, [status, userId])
}
