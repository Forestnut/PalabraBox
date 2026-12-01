import { describe, expect, it, vi } from 'vitest'
import {
  ensureSession,
  isValidEmail,
  sendMagicLink,
  signInWithGoogle,
  type AuthLike,
} from './authActions'

const session = { user: { id: 'u1', is_anonymous: true } }

function fakeAuth(overrides: Partial<AuthLike> = {}): AuthLike {
  return {
    getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
    signInAnonymously: vi.fn().mockResolvedValue({ data: { session }, error: null }),
    signInWithOAuth: vi.fn().mockResolvedValue({ data: {}, error: null }),
    linkIdentity: vi.fn().mockResolvedValue({ data: {}, error: null }),
    signInWithOtp: vi.fn().mockResolvedValue({ data: {}, error: null }),
    updateUser: vi.fn().mockResolvedValue({ data: {}, error: null }),
    ...overrides,
  } as AuthLike
}

describe('ensureSession', () => {
  it('keeps an existing session without signing in again', async () => {
    const auth = fakeAuth({
      getSession: vi.fn().mockResolvedValue({ data: { session }, error: null }),
    })
    expect(await ensureSession(auth)).toBe(session)
    expect(auth.signInAnonymously).not.toHaveBeenCalled()
  })

  it('starts an anonymous guest session when there is none', async () => {
    const auth = fakeAuth()
    expect(await ensureSession(auth)).toBe(session)
    expect(auth.signInAnonymously).toHaveBeenCalledOnce()
  })

  it('returns null (guest stays local) when anonymous sign-in is unavailable', async () => {
    const auth = fakeAuth({
      signInAnonymously: vi
        .fn()
        .mockResolvedValue({ data: { session: null }, error: { message: 'disabled' } }),
    })
    expect(await ensureSession(auth)).toBeNull()
  })

  it('never throws, even when the network call rejects', async () => {
    const auth = fakeAuth({ getSession: vi.fn().mockRejectedValue(new Error('offline')) })
    expect(await ensureSession(auth)).toBeNull()
  })
})

describe('signInWithGoogle', () => {
  it('links Google to the guest so progress stays on the same user', async () => {
    const auth = fakeAuth()
    await signInWithGoogle(auth, true, 'https://app.test/menu')
    expect(auth.linkIdentity).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: 'https://app.test/menu' },
    })
    expect(auth.signInWithOAuth).not.toHaveBeenCalled()
  })

  it('signs in normally when not a guest', async () => {
    const auth = fakeAuth()
    await signInWithGoogle(auth, false, 'https://app.test/menu')
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: 'https://app.test/menu' },
    })
  })

  it('reports provider errors', async () => {
    const auth = fakeAuth({
      linkIdentity: vi.fn().mockResolvedValue({ data: {}, error: { message: 'nope' } }),
    })
    expect(await signInWithGoogle(auth, true, 'x')).toEqual({ ok: false, message: 'nope' })
  })
})

describe('sendMagicLink', () => {
  it('attaches the e-mail to the guest (confirmation mail) so progress is kept', async () => {
    const auth = fakeAuth()
    const res = await sendMagicLink(auth, true, 'ana@example.com', 'https://app.test/menu')
    expect(auth.updateUser).toHaveBeenCalledWith(
      { email: 'ana@example.com' },
      { emailRedirectTo: 'https://app.test/menu' },
    )
    expect(res).toEqual({ ok: true })
  })

  it('sends a normal magic link to a returning user', async () => {
    const auth = fakeAuth()
    await sendMagicLink(auth, false, 'ana@example.com', 'https://app.test/menu')
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'ana@example.com',
      options: { emailRedirectTo: 'https://app.test/menu', shouldCreateUser: true },
    })
  })

  it('rejects an invalid address without calling the server', async () => {
    const auth = fakeAuth()
    expect(await sendMagicLink(auth, true, 'not-an-email', 'x')).toEqual({
      ok: false,
      message: 'invalid_email',
    })
    expect(auth.updateUser).not.toHaveBeenCalled()
  })
})

describe('isValidEmail', () => {
  it('accepts plain addresses and trims', () => {
    expect(isValidEmail(' ana@example.com ')).toBe(true)
    expect(isValidEmail('ana@')).toBe(false)
    expect(isValidEmail('')).toBe(false)
  })
})
