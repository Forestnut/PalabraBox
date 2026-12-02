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
      resetLocal: () => set({ states: {} }),
    }),
    { name: 'palabrabox-cards-srs', version: 1 },
  ),
)
