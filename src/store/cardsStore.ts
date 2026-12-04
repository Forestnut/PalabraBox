/**
 * Flashcard study state per lexeme id, kept in this browser (guests and accounts alike).
 * Syncing it to an account arrives with the server-side SRS table (stage 3.4).
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { grade, newState, type CardState, type Grade } from '../cards/srs'

interface CardsState {
  states: Record<string, CardState>
  review: (id: string, result: Grade, now?: Date) => void
  /** Undo: put a card back to how it was before it was graded (undefined = never studied). */
  restore: (id: string, state: CardState | undefined) => void
  /** Forget the study state of some cards (a set's "reset"). */
  resetCards: (ids: readonly string[]) => void
  /** Sign-out: the next person on a shared device starts clean. */
  resetLocal: () => void
}

export const useCardsStore = create<CardsState>()(
  persist(
    (set) => ({
      states: {},
      review: (id, result, now = new Date()) =>
        set((s) => ({
          states: { ...s.states, [id]: grade(s.states[id] ?? newState(now), result, now) },
        })),
      restore: (id, state) =>
        set((s) => {
          const states = { ...s.states }
          if (state) states[id] = state
          else delete states[id]
          return { states }
        }),
      resetCards: (ids) =>
        set((s) => {
          const states = { ...s.states }
          for (const id of ids) delete states[id]
          return { states }
        }),
      resetLocal: () => set({ states: {} }),
    }),
    { name: 'palabrabox-cards-srs', version: 1 },
  ),
)
