// Pure auth flows, parameterised on the Supabase auth client so they can be unit-tested.
//
// Guests are anonymous Supabase users. Signing up never creates a second user: Google is linked to
// the guest (`linkIdentity`) and an e-mail is attached with `updateUser`, so the progress already
// stored under the guest's id stays with the account.

import type { Session, SupabaseClient } from '@supabase/supabase-js'

export type AuthLike = Pick<
  SupabaseClient['auth'],
  | 'getSession'
  | 'signInAnonymously'
  | 'signInWithOAuth'
  | 'linkIdentity'
  | 'signInWithOtp'
  | 'updateUser'
>

export type ActionResult = { ok: true } | { ok: false; message: string }

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim())
}

/**
 * Returns the current session, starting an anonymous guest session when there is none.
 * Resolves to null (never throws) when that is impossible — e.g. anonymous sign-ins are switched off
 * or the device is offline — so the app keeps working as a local-only guest.
 */
export async function ensureSession(auth: AuthLike): Promise<Session | null> {
  try {
    const { data } = await auth.getSession()
    if (data.session) return data.session
    const { data: anon, error } = await auth.signInAnonymously()
    return error ? null : anon.session
  } catch {
    return null
  }
}

export async function signInWithGoogle(
  auth: AuthLike,
  isGuest: boolean,
  redirectTo: string,
): Promise<ActionResult> {
  const args = { provider: 'google' as const, options: { redirectTo } }
  try {
    const { error } = isGuest ? await auth.linkIdentity(args) : await auth.signInWithOAuth(args)
    return error ? { ok: false, message: error.message } : { ok: true }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) }
  }
}

export async function sendMagicLink(
  auth: AuthLike,
  isGuest: boolean,
  email: string,
  redirectTo: string,
): Promise<ActionResult> {
  const address = email.trim()
  if (!isValidEmail(address)) return { ok: false, message: 'invalid_email' }
  try {
    const { error } = isGuest
      ? await auth.updateUser({ email: address }, { emailRedirectTo: redirectTo })
      : await auth.signInWithOtp({
          email: address,
          options: { emailRedirectTo: redirectTo, shouldCreateUser: true },
        })
    return error ? { ok: false, message: error.message } : { ok: true }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) }
  }
}
