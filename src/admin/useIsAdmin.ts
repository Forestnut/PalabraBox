import { useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useAuth } from '../auth/AuthProvider'
import { supabase } from '../lib/supabase'
import { fetchIsAdmin } from './adminApi'

/** Whether the signed-in user may use the owner's test tools (asks the server once per user). */
export function useIsAdmin(): boolean {
  const { userId } = useAuth()
  const [answer, setAnswer] = useState<{ userId: string; admin: boolean } | null>(null)

  useEffect(() => {
    if (!userId) return
    let alive = true
    void fetchIsAdmin(supabase as unknown as SupabaseClient).then((admin) => {
      if (alive) setAnswer({ userId, admin })
    })
    return () => {
      alive = false
    }
  }, [userId])

  return !!userId && answer?.userId === userId && answer.admin
}
