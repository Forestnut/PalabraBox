// Answer text helpers. Word boundaries match scripts/content/text.mjs, so a blank index written by the
// content linter points at the same word here.

const WORD = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu

/** Word tokens of a sentence (punctuation dropped, typographic apostrophes made plain). */
export function tokenize(text: string): string[] {
  return (text.match(WORD) ?? []).map((t) => t.replace(/’/g, "'"))
}

/** Comparison key: lowercase words joined by single spaces. Accents are kept (está ≠ esta). */
export function normalizeAnswer(text: string): string {
  return tokenize(text).join(' ').toLowerCase()
}

function stripAccents(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '')
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    prev = cur
  }
  return prev[b.length]
}

/** A one-letter slip is forgiven only in answers at least this long ("yes"/"yet" must stay wrong). */
const MIN_TYPO_LENGTH = 6

export type TextVerdict = 'correct' | 'accent' | 'typo' | 'wrong'

export interface TextGrade {
  verdict: TextVerdict
  /** The accepted answer the input matched, or the main answer when it matched none. */
  matched: string
}

/** `accepted[0]` is the main answer; the rest are accepted variants. */
export function gradeText(input: string, accepted: readonly string[]): TextGrade {
  const given = normalizeAnswer(input)
  const main = accepted[0] ?? ''
  if (!given) return { verdict: 'wrong', matched: main }

  const keys = accepted.map((a) => ({ text: a, key: normalizeAnswer(a) }))
  const exact = keys.find((k) => k.key === given)
  if (exact) return { verdict: 'correct', matched: exact.text }

  const bare = stripAccents(given)
  const accent = keys.find((k) => stripAccents(k.key) === bare)
  if (accent) return { verdict: 'accent', matched: accent.text }

  const typo = keys.find((k) => k.key.length >= MIN_TYPO_LENGTH && levenshtein(k.key, given) <= 1)
  if (typo) return { verdict: 'typo', matched: typo.text }

  return { verdict: 'wrong', matched: main }
}

/** Counts as a right answer (a flagged accent or typo still passes). */
export function isPass(verdict: TextVerdict): boolean {
  return verdict !== 'wrong'
}

/** Splits `text` around its `index`-th word for a fill-in-the-blank prompt. */
export function splitForBlank(
  text: string,
  index: number,
): { before: string; answer: string; after: string } | null {
  let i = 0
  for (const m of text.matchAll(WORD)) {
    if (i === index) {
      const start = m.index ?? 0
      return {
        before: text.slice(0, start),
        answer: m[0].replace(/’/g, "'"),
        after: text.slice(start + m[0].length),
      }
    }
    i++
  }
  return null
}
