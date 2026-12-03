import { useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useAuth } from '../auth/AuthProvider'
import { supabase } from '../lib/supabase'
import { fetchIsAdmin } from './adminApi'

export type AdminStatus = 'loading' | 'admin' | 'no'

/** Whether the signed-in user may use the owner's tools (asks the server once per user). */
export function useAdminStatus(): AdminStatus {
  const { userId, status } = useAuth()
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

  if (!userId) return status === 'loading' ? 'loading' : 'no'
  if (answer?.userId !== userId) return 'loading'
  return answer.admin ? 'admin' : 'no'
}

export function useIsAdmin(): boolean {
  return useAdminStatus() === 'admin'
}
