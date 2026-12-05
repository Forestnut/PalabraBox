import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { currentSession, sendMagicLink, signInWithGoogle, type ActionResult } from './authActions'
import { useCourseProgressStore } from '../store/courseProgressStore'
import { useMistakesStore } from '../store/mistakesStore'
import { useCardsStore } from '../store/cardsStore'

export type AuthStatus = 'loading' | 'guest' | 'account'

interface AuthContextValue {
  /** `guest` = no account: public content, progress kept only in this browser. */
  status: AuthStatus
  session: Session | null
  userId: string | null
  email: string | null
  signInWithGoogle: () => Promise<ActionResult>
  sendMagicLink: (email: string) => Promise<ActionResult>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

function statusOf(session: Session | null): AuthStatus {
  return session ? 'account' : 'guest'
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(!isSupabaseConfigured)

  useEffect(() => {
    if (!isSupabaseConfigured) return
    let alive = true
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      if (alive) setSession(next)
    })
    void currentSession(supabase.auth).then((s) => {
      if (!alive) return
      setSession(s)
      setReady(true)
    })
    return () => {
      alive = false
      sub.subscription.unsubscribe()
    }
  }, [])

  const value = useMemo<AuthContextValue>(() => {
    const redirectTo = `${window.location.origin}/menu`
    return {
      status: ready ? statusOf(session) : 'loading',
      session,
      userId: session?.user.id ?? null,
      email: session?.user.email ?? null,
      signInWithGoogle: () => signInWithGoogle(supabase.auth, redirectTo),
      sendMagicLink: (email) => sendMagicLink(supabase.auth, email, redirectTo),
      signOut: async () => {
        await supabase.auth.signOut()
        // Back to guest: the account's cached progress must not stay visible on a shared device.
        useCourseProgressStore.getState().resetLocal()
        useCardsStore.getState().resetLocal()
        useMistakesStore.getState().resetLocal()
        setSession(null)
      },
    }
  }, [session, ready])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
