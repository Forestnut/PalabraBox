// Keeps the flashcard study state of a signed-in account in step with the server (`sync_cards`):
// the device pushes its cards, the server keeps the newer copy of each and sends the merged set back.

import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { CardState } from './srs'

const rowSchema = z.object({
  id: z.string(),
  box: z.number().int().min(0).max(5),
  due_at: z.string(),
  reps: z.number().int().min(0),
  lapses: z.number().int().min(0),
  updated_at: z.string(),
  stability: z.number().nullish(),
  difficulty: z.number().nullish(),
})

const EPOCH = new Date(0).toISOString()

function stamp(state: CardState): string {
  return state.updatedAt ?? EPOCH
}

/** The newer copy of each card wins; on a tie the device keeps its own. */
export function mergeCards(
  local: Record<string, CardState>,
  remote: Record<string, CardState>,
): Record<string, CardState> {
  const out: Record<string, CardState> = { ...local }
  for (const [id, theirs] of Object.entries(remote)) {
    const mine = out[id]
    if (!mine || new Date(stamp(theirs)).getTime() > new Date(stamp(mine)).getTime())
      out[id] = theirs
  }
  return out
}

function toPayload(states: Record<string, CardState>) {
  return Object.entries(states).map(([id, s]) => ({
    id,
    box: s.box,
    due_at: s.dueAt,
    reps: s.reps,
    lapses: s.lapses,
    updated_at: stamp(s),
    stability: s.stability ?? null,
    difficulty: s.difficulty ?? null,
  }))
}

/** Push `states`, forget `forget`, and return the account's merged cards; null when it cannot be reached. */
export async function syncCards(
  db: SupabaseClient,
  states: Record<string, CardState>,
  forget: readonly string[],
): Promise<Record<string, CardState> | null> {
  try {
    const { data, error } = await db.rpc('sync_cards', {
      p_cards: toPayload(states),
      p_forget: [...forget],
    })
    if (error) return null
    const rows = z.array(rowSchema).safeParse(data)
    if (!rows.success) return null
    const out: Record<string, CardState> = {}
    for (const r of rows.data) {
      out[r.id] = {
        box: r.box,
        dueAt: r.due_at,
        reps: r.reps,
        lapses: r.lapses,
        ...(r.stability != null && r.difficulty != null
          ? { stability: r.stability, difficulty: r.difficulty }
          : {}),
        updatedAt: r.updated_at,
      }
    }
    return out
  } catch {
    return null
  }
}
