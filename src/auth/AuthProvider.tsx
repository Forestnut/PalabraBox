import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { ensureSession, sendMagicLink, signInWithGoogle, type ActionResult } from './authActions'

export type AuthStatus = 'loading' | 'guest' | 'account' | 'local'

interface AuthContextValue {
  /** `local` = no Supabase session available (offline, or anonymous sign-ins disabled): progress stays on this device. */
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
  if (!session) return 'local'
  return session.user.is_anonymous ? 'guest' : 'account'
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
    void ensureSession(supabase.auth).then((s) => {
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
    const isGuest = session?.user.is_anonymous ?? false
    const redirectTo = `${window.location.origin}/menu`
    return {
      status: ready ? statusOf(session) : 'loading',
      session,
      userId: session?.user.id ?? null,
      email: session?.user.email ?? null,
      signInWithGoogle: () => signInWithGoogle(supabase.auth, isGuest, redirectTo),
      sendMagicLink: (email) => sendMagicLink(supabase.auth, isGuest, email, redirectTo),
      signOut: async () => {
        await supabase.auth.signOut()
        // The next visit starts a fresh guest; this one falls back to a new anonymous session.
        setSession(await ensureSession(supabase.auth))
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
