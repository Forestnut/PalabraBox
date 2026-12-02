import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  cleanDisplayName,
  deleteMyAccount,
  exportMyData,
  fetchProfile,
  updateProfile,
} from './profileApi'

/** A tiny chainable stand-in for the query builder: every method returns the same thenable. */
function fakeDb(
  result: { data?: unknown; error?: { message: string } | null },
  calls: string[] = [],
) {
  const chain: Record<string, unknown> = {}
  for (const m of ['select', 'update', 'eq', 'order', 'range', 'maybeSingle', 'single']) {
    chain[m] = (...args: unknown[]) => {
      calls.push(`${m}(${args.map((a) => JSON.stringify(a)).join(',')})`)
      return chain
    }
  }
  chain.then = (resolve: (v: unknown) => unknown) => resolve({ data: null, error: null, ...result })
  return {
    db: {
      from: (t: string) => {
        calls.push(`from(${t})`)
        return chain
      },
      rpc: vi.fn().mockResolvedValue({ error: result.error ?? null }),
    } as unknown as SupabaseClient,
    calls,
  }
}

describe('cleanDisplayName', () => {
  it('trims, collapses spaces and limits to 40 characters', () => {
    expect(cleanDisplayName('  Ana   María ')).toBe('Ana María')
    expect(cleanDisplayName('x'.repeat(60))).toHaveLength(40)
  })
  it('turns an empty name into null', () => {
    expect(cleanDisplayName('   ')).toBeNull()
  })
})

describe('fetchProfile', () => {
  it('parses the profile row', async () => {
    const { db } = fakeDb({ data: { display_name: 'Ana', ui_lang: 'es', daily_goal: 3 } })
    expect(await fetchProfile(db)).toEqual({ displayName: 'Ana', uiLang: 'es', dailyGoal: 3 })
  })
  it('returns null on an error or an unexpected shape', async () => {
    expect(await fetchProfile(fakeDb({ error: { message: 'boom' } }).db)).toBeNull()
    expect(await fetchProfile(fakeDb({ data: { nope: 1 } }).db)).toBeNull()
  })
})

describe('updateProfile', () => {
  it('writes only the allowed, cleaned fields for this user', async () => {
    const { db, calls } = fakeDb({})
    const res = await updateProfile(db, 'u1', { displayName: '  Ana ', dailyGoal: 4 })
    expect(res.ok).toBe(true)
    expect(calls).toContain('update({"display_name":"Ana","daily_goal":4})')
    expect(calls).toContain('eq("id","u1")')
  })
  it('rejects a goal outside 1-10 without calling the server', async () => {
    const { db, calls } = fakeDb({})
    const res = await updateProfile(db, 'u1', { dailyGoal: 11 })
    expect(res.ok).toBe(false)
    expect(calls).toEqual([])
  })
  it('reports a server error', async () => {
    const res = await updateProfile(fakeDb({ error: { message: 'denied' } }).db, 'u1', {
      dailyGoal: 2,
    })
    expect(res).toEqual({ ok: false, message: 'denied' })
  })
})

describe('exportMyData', () => {
  it('bundles every user table', async () => {
    const { db, calls } = fakeDb({ data: [{ a: 1 }] })
    const out = await exportMyData(db)
    expect(out && Object.keys(out.tables).sort()).toEqual([
      'daily_activity',
      'enrollments',
      'lesson_progress',
      'profiles',
      'wallet_ledger',
    ])
    expect(calls.filter((c) => c.startsWith('from(')).length).toBe(5)
  })
  it('pages through tables larger than the API row cap', async () => {
    const ranges: string[] = []
    const pages = [Array(1000).fill({ a: 1 }), Array(5).fill({ a: 1 })]
    let i = 0
    const chain: Record<string, unknown> = {}
    chain.select = () => chain
    chain.order = () => chain
    chain.range = (a: number, b: number) => {
      ranges.push(`${a}-${b}`)
      return Promise.resolve({ data: pages[i++] ?? [], error: null })
    }
    const db = {
      from: (t: string) =>
        t === 'daily_activity'
          ? chain
          : {
              select: () => ({
                order: () => ({ range: () => Promise.resolve({ data: [], error: null }) }),
              }),
            },
    } as unknown as SupabaseClient
    const out = await exportMyData(db)
    expect(out?.tables.daily_activity).toHaveLength(1005)
    expect(ranges).toEqual(['0-999', '1000-1999'])
  })
  it('returns null when any table fails', async () => {
    expect(await exportMyData(fakeDb({ error: { message: 'x' } }).db)).toBeNull()
  })
})

describe('deleteMyAccount', () => {
  it('calls the RPC', async () => {
    const { db } = fakeDb({})
    expect((await deleteMyAccount(db)).ok).toBe(true)
    expect(db.rpc).toHaveBeenCalledWith('delete_my_account')
  })
  it('reports failure', async () => {
    expect((await deleteMyAccount(fakeDb({ error: { message: 'no' } }).db)).ok).toBe(false)
  })
})
