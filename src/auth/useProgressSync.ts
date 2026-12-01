import { useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { syncProgress } from '../course/progressSync'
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
    void syncProgress(
      supabase as unknown as SupabaseClient,
      useCourseProgressStore.getState().lessons,
    ).then((merged) => {
      if (alive && merged) useCourseProgressStore.getState().replaceLessons(merged)
    })
    return () => {
      alive = false
    }
  }, [userId])
}
