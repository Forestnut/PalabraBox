import { describe, expect, it, vi } from 'vitest'
import {
  currentSession,
  isValidEmail,
  sendMagicLink,
  signInWithGoogle,
  type AuthLike,
} from './authActions'

const session = { user: { id: 'u1' } }

function fakeAuth(overrides: Partial<AuthLike> = {}): AuthLike {
  return {
    getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
    signInWithOAuth: vi.fn().mockResolvedValue({ data: {}, error: null }),
    signInWithOtp: vi.fn().mockResolvedValue({ data: {}, error: null }),
    ...overrides,
  } as AuthLike
}

describe('currentSession', () => {
  it('returns the stored session', async () => {
    const auth = fakeAuth({
      getSession: vi.fn().mockResolvedValue({ data: { session }, error: null }),
    })
    expect(await currentSession(auth)).toBe(session)
  })

  it('is null for a guest and never creates a session', async () => {
    const auth = fakeAuth()
    expect(await currentSession(auth)).toBeNull()
    expect(auth.signInWithOtp).not.toHaveBeenCalled()
  })

  it('never throws, even when the call rejects', async () => {
    const auth = fakeAuth({ getSession: vi.fn().mockRejectedValue(new Error('offline')) })
    expect(await currentSession(auth)).toBeNull()
  })
})

describe('signInWithGoogle', () => {
  it('starts the Google OAuth flow with the redirect', async () => {
    const auth = fakeAuth()
    expect(await signInWithGoogle(auth, 'https://app.test/menu')).toEqual({ ok: true })
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: 'https://app.test/menu' },
    })
  })

  it('reports provider errors', async () => {
    const auth = fakeAuth({
      signInWithOAuth: vi.fn().mockResolvedValue({ data: {}, error: { message: 'nope' } }),
    })
    expect(await signInWithGoogle(auth, 'x')).toEqual({ ok: false, message: 'nope' })
  })
})

describe('sendMagicLink', () => {
  it('sends a magic link, creating the account when needed', async () => {
    const auth = fakeAuth()
    const res = await sendMagicLink(auth, ' ana@example.com ', 'https://app.test/menu')
    expect(res).toEqual({ ok: true })
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'ana@example.com',
      options: { emailRedirectTo: 'https://app.test/menu', shouldCreateUser: true },
    })
  })

  it('rejects an invalid address without calling the server', async () => {
    const auth = fakeAuth()
    expect(await sendMagicLink(auth, 'not-an-email', 'x')).toEqual({
      ok: false,
      message: 'invalid_email',
    })
    expect(auth.signInWithOtp).not.toHaveBeenCalled()
  })

  it('reports server errors', async () => {
    const auth = fakeAuth({
      signInWithOtp: vi.fn().mockResolvedValue({ data: {}, error: { message: 'rate limit' } }),
    })
    expect(await sendMagicLink(auth, 'ana@example.com', 'x')).toEqual({
      ok: false,
      message: 'rate limit',
    })
  })
})

describe('isValidEmail', () => {
  it('accepts plain addresses and trims', () => {
    expect(isValidEmail(' ana@example.com ')).toBe(true)
    expect(isValidEmail('ana@')).toBe(false)
    expect(isValidEmail('')).toBe(false)
  })
})
