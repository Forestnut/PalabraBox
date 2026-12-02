// Pure auth flows, parameterised on the Supabase auth client so they can be unit-tested.
//
// A guest is NOT a Supabase user: guests have no session, play the public course content with the
// anon key and keep progress in this browser only. Signing in (Google or e-mail magic link) creates
// or opens the account, and the local progress is then pushed to it (see course/progressSync.ts).

import type { Session, SupabaseClient } from '@supabase/supabase-js'

export type AuthLike = Pick<
  SupabaseClient['auth'],
  'getSession' | 'signInWithOAuth' | 'signInWithOtp'
>

export type ActionResult = { ok: true } | { ok: false; message: string }

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim())
}

/** The stored session, or null for a guest. Never throws (offline, storage blocked, …). */
export async function currentSession(auth: AuthLike): Promise<Session | null> {
  try {
    const { data } = await auth.getSession()
    return data.session
  } catch {
    return null
  }
}

export async function signInWithGoogle(auth: AuthLike, redirectTo: string): Promise<ActionResult> {
  try {
    const { error } = await auth.signInWithOAuth({ provider: 'google', options: { redirectTo } })
    return error ? { ok: false, message: error.message } : { ok: true }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) }
  }
}

export async function sendMagicLink(
  auth: AuthLike,
  email: string,
  redirectTo: string,
): Promise<ActionResult> {
  const address = email.trim()
  if (!isValidEmail(address)) return { ok: false, message: 'invalid_email' }
  try {
    const { error } = await auth.signInWithOtp({
      email: address,
      options: { emailRedirectTo: redirectTo, shouldCreateUser: true },
    })
    return error ? { ok: false, message: error.message } : { ok: true }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) }
  }
}
