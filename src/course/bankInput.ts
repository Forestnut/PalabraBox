// Pure helpers for the word bank: placing a tile and resolving what the learner typed.

export interface BankTile {
  id: string
  text: string
}

/** Puts `id` into `picked` at `index` (end when omitted). A tile that is already placed stays where it is. */
export function insertAt(picked: readonly string[], id: string, index?: number): string[] {
  if (picked.includes(id)) return [...picked]
  const at = index === undefined ? picked.length : Math.max(0, Math.min(index, picked.length))
  return [...picked.slice(0, at), id, ...picked.slice(at)]
}

const clean = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}'’-]/gu, '')

/**
 * Which unused tile the typed letters mean, like typing in Duolingo's word bank.
 * - not committing: only an exact match that no longer word could extend ("you"; not "thank" while "thanks" exists)
 * - committing (space/enter): the exact match, else the first unused tile starting with the letters
 */
export function resolveTyped(
  typed: string,
  tiles: readonly BankTile[],
  picked: readonly string[],
  commit: boolean,
): string | null {
  const word = clean(typed)
  if (!word) return null
  const free = tiles.filter((t) => !picked.includes(t.id))
  const exact = free.find((t) => clean(t.text) === word)
  if (!commit) {
    const extendable = free.some((t) => clean(t.text) !== word && clean(t.text).startsWith(word))
    return exact && !extendable ? exact.id : null
  }
  if (exact) return exact.id
  return free.find((t) => clean(t.text).startsWith(word))?.id ?? null
}
