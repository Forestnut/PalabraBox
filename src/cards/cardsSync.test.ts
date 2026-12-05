import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { mergeCards, syncCards } from './cardsSync'
import type { CardState } from './srs'

const card = (box: number, updatedAt?: string): CardState => ({
  box,
  dueAt: '2026-12-10T00:00:00.000Z',
  reps: box,
  lapses: 0,
  updatedAt,
})
const db = (rpc: ReturnType<typeof vi.fn>) => ({ rpc }) as unknown as SupabaseClient

describe('mergeCards', () => {
  it('keeps the newer copy of each card and adds cards only one side has', () => {
    const local = { a: card(1, '2026-12-02T00:00:00Z'), b: card(2, '2026-12-01T00:00:00Z') }
    const remote = {
      a: card(3, '2026-12-01T00:00:00Z'),
      b: card(4, '2026-12-03T00:00:00Z'),
      c: card(5, '2026-12-01T00:00:00Z'),
    }
    const out = mergeCards(local, remote)
    expect(out.a.box).toBe(1)
    expect(out.b.box).toBe(4)
    expect(out.c.box).toBe(5)
  })

  it('lets the account win over a legacy local card without a timestamp, and keeps ties local', () => {
    expect(mergeCards({ a: card(1) }, { a: card(4, '2026-12-01T00:00:00Z') }).a.box).toBe(4)
    expect(
      mergeCards({ a: card(1, '2026-12-01T00:00:00Z') }, { a: card(4, '2026-12-01T00:00:00Z') }).a
        .box,
    ).toBe(1)
  })
})

describe('syncCards', () => {
  it('sends the cards and the reset ids, and maps the merged rows back', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [
        {
          id: 'x',
          box: 2,
          due_at: '2026-12-10T00:00:00Z',
          reps: 2,
          lapses: 1,
          updated_at: '2026-12-02T00:00:00Z',
        },
      ],
      error: null,
    })
    const out = await syncCards(db(rpc), { y: card(1, '2026-12-01T00:00:00Z') }, ['z'])
    expect(rpc).toHaveBeenCalledWith('sync_cards', {
      p_cards: [
        {
          id: 'y',
          box: 1,
          due_at: '2026-12-10T00:00:00.000Z',
          reps: 1,
          lapses: 0,
          updated_at: '2026-12-01T00:00:00Z',
          stability: null,
          difficulty: null,
        },
      ],
      p_forget: ['z'],
    })
    expect(out).toEqual({
      x: {
        box: 2,
        dueAt: '2026-12-10T00:00:00Z',
        reps: 2,
        lapses: 1,
        updatedAt: '2026-12-02T00:00:00Z',
      },
    })
  })

  it('carries FSRS stability and difficulty both ways', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [
        {
          id: 'x',
          box: 3,
          due_at: '2026-12-10T00:00:00Z',
          reps: 2,
          lapses: 0,
          updated_at: '2026-12-02T00:00:00Z',
          stability: 8.5,
          difficulty: 5.2,
        },
      ],
      error: null,
    })
    const mine = { ...card(1, '2026-12-01T00:00:00Z'), stability: 3.1, difficulty: 6 }
    const out = await syncCards(db(rpc), { y: mine }, [])
    expect(rpc.mock.calls[0][1].p_cards[0]).toMatchObject({ stability: 3.1, difficulty: 6 })
    expect(out?.x).toMatchObject({ stability: 8.5, difficulty: 5.2 })
  })

  it('is null when the call fails or the rows are malformed', async () => {
    expect(
      await syncCards(
        db(vi.fn().mockResolvedValue({ data: null, error: { message: 'x' } })),
        {},
        [],
      ),
    ).toBeNull()
    expect(
      await syncCards(db(vi.fn().mockResolvedValue({ data: [{ id: 1 }], error: null })), {}, []),
    ).toBeNull()
    expect(await syncCards(db(vi.fn().mockRejectedValue(new Error('offline'))), {}, [])).toBeNull()
  })
})
