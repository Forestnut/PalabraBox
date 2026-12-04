import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { HEART_PACKS, HEART_PRICES, MAX_HEARTS, buyHearts, fetchBoxcoins } from './walletApi'

const dbWith = (rpc: ReturnType<typeof vi.fn>) => ({ rpc }) as unknown as SupabaseClient

describe('fetchBoxcoins', () => {
  it('returns the balance', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: 42, error: null })
    expect(await fetchBoxcoins(dbWith(rpc))).toBe(42)
    expect(rpc).toHaveBeenCalledWith('get_boxcoins')
  })
  it('is null when refused or offline', async () => {
    expect(
      await fetchBoxcoins(
        dbWith(vi.fn().mockResolvedValue({ data: null, error: { message: 'x' } })),
      ),
    ).toBeNull()
    expect(await fetchBoxcoins(dbWith(vi.fn().mockRejectedValue(new Error('offline'))))).toBeNull()
  })
})

describe('buyHearts', () => {
  it('returns the new balance', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: 30, error: null })
    expect(await buyHearts(dbWith(rpc), 1)).toEqual({ ok: true, balance: 30 })
    expect(rpc).toHaveBeenCalledWith('buy_hearts', { p_count: 1 })
  })
  it('tells a shortage from a failure', async () => {
    const short = vi
      .fn()
      .mockResolvedValue({ data: null, error: { message: 'insufficient_boxcoins' } })
    expect(await buyHearts(dbWith(short), 3)).toEqual({ ok: false, reason: 'short' })
    const other = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } })
    expect(await buyHearts(dbWith(other), 3)).toEqual({ ok: false, reason: 'failed' })
    expect(await buyHearts(dbWith(vi.fn().mockRejectedValue(new Error('offline'))), 1)).toEqual({
      ok: false,
      reason: 'failed',
    })
  })
})

describe('price list', () => {
  it('has a price for every pack and three hearts cost less than three single ones', () => {
    expect(HEART_PACKS.map((p) => HEART_PRICES[p])).toEqual([20, 50])
    expect(HEART_PRICES[3]).toBeLessThan(HEART_PRICES[1] * 3)
    expect(MAX_HEARTS).toBe(3)
  })
})
