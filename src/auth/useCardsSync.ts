import { useEffect } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { mergeCards, syncCards } from '../cards/cardsSync'
import { useCardsStore } from '../store/cardsStore'
import { useAuth } from './AuthProvider'

const PUSH_DELAY_MS = 4000

/**
 * For a signed-in account: pulls its flashcard progress on start and when the device comes back
 * online, and pushes changes a few seconds after the last review. Guests keep cards on the device only.
 */
export function useCardsSync() {
  const { status, userId } = useAuth()
  useEffect(() => {
    if (status !== 'account' || !userId) return
    const db = supabase as unknown as SupabaseClient
    let alive = true
    let timer: ReturnType<typeof setTimeout> | undefined
    let running = false
    let applying = false

    const run = async () => {
      if (running) return
      running = true
      try {
        const { states, pendingForget } = useCardsStore.getState()
        const remote = await syncCards(db, states, pendingForget)
        if (!alive || !remote) return
        // Reviews made while the call was in flight are newer than the snapshot we sent
        const current = useCardsStore.getState()
        const merged = mergeCards(current.states, remote)
        // Cards reset while the call was in flight must not come back from the server's older copy
        for (const id of current.pendingForget) if (!pendingForget.includes(id)) delete merged[id]
        applying = true
        current.applySync(merged, pendingForget)
        applying = false
      } finally {
        running = false
      }
    }
    const schedule = () => {
      clearTimeout(timer)
      timer = setTimeout(() => void run(), PUSH_DELAY_MS)
    }

    void run()
    const unsubscribe = useCardsStore.subscribe((s, prev) => {
      if (applying) return
      if (s.states !== prev.states || s.pendingForget !== prev.pendingForget) schedule()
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
