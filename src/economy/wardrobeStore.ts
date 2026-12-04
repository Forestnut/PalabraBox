import { create } from 'zustand'
import { OUTFITS, outfitById } from './outfits'
import type { OwnedOutfit } from './outfitApi'

interface WardrobeState {
  /** Outfit ids Boxik wears right now (at most one per slot). Not persisted: the server is the source. */
  worn: string[]
  /** Everything owned, so the shop can tell Buy from Wear. */
  owned: string[]
  loaded: boolean
  setOutfits: (all: readonly OwnedOutfit[]) => void
  clear: () => void
}

export const useWardrobeStore = create<WardrobeState>()((set) => ({
  worn: [],
  owned: [],
  loaded: false,
  setOutfits: (all) =>
    set({
      // Unknown ids (an outfit a newer app version sells) are ignored rather than drawn wrong.
      owned: all.map((o) => o.id).filter((id) => outfitById(id)),
      worn: all.filter((o) => o.equipped && outfitById(o.id)).map((o) => o.id),
      loaded: true,
    }),
  clear: () => set({ worn: [], owned: [], loaded: false }),
}))

/** Catalog order, so layers always stack the same way. */
export function sortOutfits(ids: readonly string[]): string[] {
  return OUTFITS.map((o) => o.id).filter((id) => ids.includes(id))
}
