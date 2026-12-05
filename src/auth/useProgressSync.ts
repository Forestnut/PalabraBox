import { useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { syncProgress } from '../course/progressSync'
import { flushQueue, pendingLessonIds } from '../course/reportQueue'
import { fetchMyStreak } from '../economy/friendsApi'
import { useCourseProgressStore } from '../store/courseProgressStore'
import { useProgressStore } from '../store/progressStore'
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
    // Queued results go first, and any that still cannot be sent are held back from the import:
    // otherwise the lesson would land as unverified guest progress and the server would pay no coins
    // when the real report arrives.
    void flushQueue(db, userId)
      .then(() =>
        syncProgress(db, useCourseProgressStore.getState().lessons, pendingLessonIds(userId)),
      )
      .then((merged) => {
        if (alive && merged) useCourseProgressStore.getState().replaceLessons(merged)
        return fetchMyStreak(db)
      })
      .then((server) => {
        if (alive && server)
          useProgressStore.getState().applyServerStreak(server.streak, server.activeToday)
      })
    const retry = () => void flushQueue(db, userId)
    window.addEventListener('online', retry)
    return () => {
      alive = false
      window.removeEventListener('online', retry)
    }
  }, [userId])
}
