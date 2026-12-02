// Turns lessons the learner has played into flashcards. Everything comes from the same schema v2
// RPC the lesson engine uses (`get_lesson`), so there is one content source and no legacy tables.

import { formLabel } from '../course/exercises'
import type { Lesson } from '../course/types'

export interface CardFace {
  text: string
  lang: string
}

export interface Card {
  /** The lexeme id: stable across lessons and devices. */
  id: string
  slug: string
  pos: string
  front: CardFace
  back: CardFace
  ipa: string | null
  /** Example sentence in both languages, when a lesson used the word in one. */
  example: { target: string; source: string } | null
}

/** One card per lexeme the learner met as something to learn (not as a wrong option). */
export function buildDeck(lessons: readonly Lesson[]): Card[] {
  const cards = new Map<string, Card>()
  for (const lesson of lessons) {
    const { source_lang: source, target_lang: target } = lesson.course
    for (const ex of lesson.exercises) {
      const tText = ex.sentence?.texts[target]?.text
      const sText = ex.sentence?.texts[source]?.text
      for (const lx of ex.lexemes) {
        if (lx.role === 'distractor') continue
        const tf = lx.forms[target]
        const sf = lx.forms[source]
        if (!tf || !sf) continue
        const example = tText && sText ? { target: tText, source: sText } : null
        const prev = cards.get(lx.id)
        if (prev) {
          if (!prev.example && example) prev.example = example
          continue
        }
        cards.set(lx.id, {
          id: lx.id,
          slug: lx.slug,
          pos: lx.pos,
          front: { text: formLabel(tf), lang: target },
          back: { text: formLabel(sf), lang: source },
          ipa: tf.ipa ?? null,
          example,
        })
      }
    }
  }
  return [...cards.values()]
}
