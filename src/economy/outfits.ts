// Boxik's wardrobe: what exists, where it is worn and what it costs. The database keeps the same
// price list (`pb_outfit`) and is the one that charges; this list is what the shop shows.

import type { StringKey } from '../course/strings'

export type OutfitSlot = 'head' | 'face' | 'neck'

export interface Outfit {
  id: string
  slot: OutfitSlot
  price: number
  name: StringKey
}

export const OUTFITS: readonly Outfit[] = [
  { id: 'party_hat', slot: 'head', price: 40, name: 'outfitPartyHat' },
  { id: 'cap', slot: 'head', price: 80, name: 'outfitCap' },
  { id: 'crown', slot: 'head', price: 150, name: 'outfitCrown' },
  { id: 'glasses', slot: 'face', price: 60, name: 'outfitGlasses' },
  { id: 'sunglasses', slot: 'face', price: 90, name: 'outfitSunglasses' },
  { id: 'bowtie', slot: 'neck', price: 50, name: 'outfitBowtie' },
]

export function outfitById(id: string): Outfit | undefined {
  return OUTFITS.find((o) => o.id === id)
}
