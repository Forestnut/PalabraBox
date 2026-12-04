import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { buyOutfit, equipOutfit, fetchMyOutfits } from './outfitApi'
import { useWardrobeStore, sortOutfits } from './wardrobeStore'

const db = (rpc: ReturnType<typeof vi.fn>) => ({ rpc }) as unknown as SupabaseClient

describe('outfit api', () => {
  it('maps the wardrobe rows', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [{ outfit_id: 'crown', slot: 'head', equipped: true }],
      error: null,
    })
    expect(await fetchMyOutfits(db(rpc))).toEqual([{ id: 'crown', equipped: true }])
  })

  it('returns null for a refused or malformed read', async () => {
    expect(
      await fetchMyOutfits(db(vi.fn().mockResolvedValue({ data: null, error: { message: 'x' } }))),
    ).toBeNull()
    expect(
      await fetchMyOutfits(db(vi.fn().mockResolvedValue({ data: [{ nope: 1 }], error: null }))),
    ).toBeNull()
    expect(await fetchMyOutfits(db(vi.fn().mockRejectedValue(new Error('offline'))))).toBeNull()
  })

  it('tells apart short, owned and failed purchases', async () => {
    const fail = (message: string) =>
      db(vi.fn().mockResolvedValue({ data: null, error: { message } }))
    expect(await buyOutfit(fail('insufficient_boxcoins'), 'cap')).toEqual({
      ok: false,
      reason: 'short',
    })
    expect(await buyOutfit(fail('already_owned'), 'cap')).toEqual({ ok: false, reason: 'owned' })
    expect(await buyOutfit(fail('boom'), 'cap')).toEqual({ ok: false, reason: 'failed' })
    const ok = db(vi.fn().mockResolvedValue({ data: 25, error: null }))
    expect(await buyOutfit(ok, 'cap')).toEqual({ ok: true, balance: 25 })
  })

  it('equip reports success', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: null })
    expect(await equipOutfit(db(rpc), 'cap', true)).toBe(true)
    expect(rpc).toHaveBeenCalledWith('equip_outfit', { p_outfit_id: 'cap', p_on: true })
    expect(
      await equipOutfit(db(vi.fn().mockResolvedValue({ error: { message: 'x' } })), 'cap', false),
    ).toBe(false)
  })
})

describe('wardrobe store', () => {
  it('keeps only known outfits and what is worn', () => {
    useWardrobeStore.getState().setOutfits([
      { id: 'crown', equipped: true },
      { id: 'cap', equipped: false },
      { id: 'jetpack', equipped: true },
    ])
    expect(useWardrobeStore.getState().owned).toEqual(['crown', 'cap'])
    expect(useWardrobeStore.getState().worn).toEqual(['crown'])
    useWardrobeStore.getState().clear()
    expect(useWardrobeStore.getState().worn).toEqual([])
  })

  it('sorts in catalog order', () => {
    expect(sortOutfits(['bowtie', 'crown', 'glasses'])).toEqual(['crown', 'glasses', 'bowtie'])
  })
})
