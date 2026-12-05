/**
 * Flashcard study state per lexeme id, kept in this browser (guests and accounts alike).
 * Accounts sync it through `sync_cards` (see `cardsSync.ts`); guests keep it only here.
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { grade, newState, type CardState, type Grade } from '../cards/srs'

interface CardsState {
  states: Record<string, CardState>
  /** Cards reset on this device that the account has not heard about yet. */
  pendingForget: string[]
  review: (id: string, result: Grade, now?: Date) => void
  /** Undo: put a card back to how it was before it was graded (undefined = never studied). */
  restore: (id: string, state: CardState | undefined) => void
  /** Forget the study state of some cards (a set's "reset"). */
  resetCards: (ids: readonly string[]) => void
  /** Take the merged state back from the account, and clear what it has now been told to forget. */
  applySync: (states: Record<string, CardState>, forgotten: readonly string[]) => void
  /** Sign-out: the next person on a shared device starts clean. */
  resetLocal: () => void
}

export const useCardsStore = create<CardsState>()(
  persist(
    (set) => ({
      states: {},
      pendingForget: [],
      review: (id, result, now = new Date()) =>
        set((s) => ({
          states: { ...s.states, [id]: grade(s.states[id] ?? newState(now), result, now) },
          // A new review supersedes a reset that has not reached the account yet.
          pendingForget: s.pendingForget.filter((x) => x !== id),
        })),
      restore: (id, state) =>
        set((s) => {
          const states = { ...s.states }
          if (state) {
            // Fresh stamp, so the undo wins over the already-synced graded state.
            states[id] = { ...state, updatedAt: new Date().toISOString() }
            return { states, pendingForget: s.pendingForget.filter((x) => x !== id) }
          }
          delete states[id]
          return { states, pendingForget: [...new Set([...s.pendingForget, id])] }
        }),
      resetCards: (ids) =>
        set((s) => {
          const states = { ...s.states }
          for (const id of ids) delete states[id]
          return { states, pendingForget: [...new Set([...s.pendingForget, ...ids])] }
        }),
      applySync: (states, forgotten) =>
        set((s) => ({
          states,
          pendingForget: s.pendingForget.filter((id) => !forgotten.includes(id)),
        })),
      resetLocal: () => set({ states: {}, pendingForget: [] }),
    }),
    { name: 'palabrabox-cards-srs', version: 1 },
  ),
)
