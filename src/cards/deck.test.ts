import { describe, expect, it } from 'vitest'
import { lessonSchema } from '../course/types'
import { lessonFixture } from '../course/__fixtures__/lesson'
import { buildDeck, buildSets } from './deck'

const lesson = lessonSchema.parse(lessonFixture)

describe('buildDeck', () => {
  const deck = buildDeck([lesson])

  it('makes one card per learned lexeme and skips pure distractors', () => {
    const slugs = deck.map((c) => c.slug)
    expect(slugs).toContain('hello')
    expect(slugs).toContain('goodbye')
    expect(new Set(slugs).size).toBe(slugs.length)
    // "thank-you", "yes", "no" only ever appear as distractors in the fixture
    expect(slugs).not.toContain('thank-you')
    expect(slugs).not.toContain('yes')
  })

  it('puts the target word on the front and the source word on the back', () => {
    const hello = deck.find((c) => c.slug === 'hello')!
    expect(hello.front).toEqual({ text: 'hello', lang: 'en' })
    expect(hello.back).toEqual({ text: 'hola', lang: 'es' })
  })

  it('attaches an example sentence when a lesson sentence uses the lexeme', () => {
    const am = deck.find((c) => c.slug === 'am')
    expect(am?.example).toEqual({ target: 'I am happy.', source: 'Estoy contento.' })
    expect(deck.find((c) => c.slug === 'hello')?.example).toBeNull()
  })

  it('merges the same lexeme across lessons', () => {
    expect(buildDeck([lesson, lesson])).toHaveLength(deck.length)
  })

  it('returns an empty deck for no lessons', () => {
    expect(buildDeck([])).toEqual([])
  })
})

describe('buildSets', () => {
  const cards = buildDeck([lesson])
  const units = [
    { id: 'u0', title: 'Unreached', icon_key: null },
    { id: lesson.unit_id, title: 'Greetings', icon_key: 'hand' },
  ]

  it('makes one set per chapter that has cards, numbered by the course order', () => {
    const sets = buildSets(units, cards)
    expect(sets).toHaveLength(1)
    expect(sets[0]).toMatchObject({
      id: lesson.unit_id,
      title: 'Greetings',
      index: 2,
      iconKey: 'hand',
    })
    expect(sets[0].cardIds).toEqual(cards.map((c) => c.id))
  })

  it('leaves out chapters the learner has not played', () => {
    expect(buildSets(units, [])).toEqual([])
  })
})
