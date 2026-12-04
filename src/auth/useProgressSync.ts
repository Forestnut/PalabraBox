import { useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { syncProgress } from '../course/progressSync'
import { flushQueue } from '../course/reportQueue'
import { useCourseProgressStore } from '../store/courseProgressStore'
import { useAuth } from './AuthProvider'
import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Keeps the local lesson-progress cache in step with the signed-in user (guest or account):
 * a different user drops the cache, then the server's progress is merged in.
 */
export function useProgressSync() {
  const { userId } = useAuth()
  useEffect(() => {
    if (!userId) return
    let alive = true
    const store = useCourseProgressStore.getState()
    store.switchOwner(userId)
    const db = supabase as unknown as SupabaseClient
    // Queued results go first: syncProgress would otherwise import those lessons as unverified
    // guest progress, and the server would then pay no coins when the real report arrives.
    void flushQueue(db, userId)
      .then(() => syncProgress(db, useCourseProgressStore.getState().lessons))
      .then((merged) => {
        if (alive && merged) useCourseProgressStore.getState().replaceLessons(merged)
      })
    const retry = () => void flushQueue(db, userId)
    window.addEventListener('online', retry)
    return () => {
      alive = false
      window.removeEventListener('online', retry)
    }
  }, [userId])
}
