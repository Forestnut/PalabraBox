import { describe, expect, it } from 'vitest'
import { lintContent } from './lint.mjs'

// ---------------------------------------------------------------- fixtures
const interjection = (slug, en, es, tags = []) => ({
  slug,
  pos: 'interjection',
  cefr: 'A1',
  tags,
  illustration: 'none',
  forms: { en: [{ lemma: en }], es: [{ lemma: es }] },
})
const noun = (slug, en, es, article, gender, tags = []) => ({
  slug,
  pos: 'noun',
  cefr: 'A1',
  tags,
  illustration: slug,
  forms: { en: [{ lemma: en }], es: [{ lemma: es, article, gender }] },
})
const sentence = (slug, en, es, lexemes = []) => ({
  slug,
  cefr: 'A1',
  tags: [],
  lexemes,
  texts: { en: [{ text: en, variants: [] }], es: [{ text: es, variants: [] }] },
})
const choice = (subject, distractors, type = 'translate_choice') => ({
  type,
  subject,
  distractors,
  payload: type === 'translate_choice' ? { direction: 'source_to_target' } : {},
  difficulty: 1,
})

/** A lint-clean content set; tests mutate a deep copy to break exactly one rule. */
function world() {
  const content = {
    lexemes: [
      interjection('hello', 'hello', 'hola'),
      interjection('goodbye', 'goodbye', 'adiós'),
      interjection('please', 'please', 'por favor', ['polite-marker']),
      interjection('thank-you', 'thank you', 'gracias', ['gratitude']),
      noun('dog', 'dog', 'perro', 'el', 'm', ['animal']),
      noun('cat', 'cat', 'gato', 'el', 'm', ['animal']),
      noun('house', 'house', 'casa', 'la', 'f', ['building']),
      noun('bird', 'bird', 'pájaro', 'el', 'm', ['animal']),
    ].map((l) => ({ ...l, file: 'lexicon/a.json' })),
    sentences: [
      sentence('yes-please', 'Yes, please.', 'Sí, por favor.', ['please']),
      sentence('coffee-please', 'Can I have a coffee, please?', '¿Me das un café, por favor?', [
        'please',
      ]),
    ].map((s) => ({ ...s, file: 'sentences/a.json' })),
    courses: [
      {
        slug: 'es-en',
        source_lang: 'es',
        target_lang: 'en',
        source_dialect: 'es-ES',
        target_dialect: 'en-GB',
        status: 'beta',
        title: { es: 'Inglés' },
        file: 'courses/es-en/course.json',
        units: [
          {
            slug: 'greetings',
            cefr: 'A1',
            sort: 1,
            title: { es: 'Saludos' },
            file: 'courses/es-en/units/01.json',
            lessons: [
              {
                slug: 'hello',
                kind: 'learn',
                sort: 1,
                title: { es: 'Hola' },
                introduces: [
                  'hello',
                  'goodbye',
                  'please',
                  'thank-you',
                  'dog',
                  'cat',
                  'house',
                  'bird',
                ],
                explanations: [],
                exercises: [
                  { ...choice('hello', ['goodbye', 'please', 'thank-you']), sort: 1 },
                  { ...choice('dog', ['cat', 'house', 'bird']), sort: 2 },
                ],
              },
            ],
          },
        ],
      },
    ],
  }
  return content
}
const clone = (v) => JSON.parse(JSON.stringify(v))
const lesson = (c) => c.courses[0].units[0].lessons[0]
const codes = (issues) => issues.map((i) => i.code)
const errorsOf = (c) => lintContent(c).filter((i) => i.severity === 'error')

describe('lintContent', () => {
  it('accepts the clean baseline without errors', () => {
    expect(errorsOf(world())).toEqual([])
  })

  it('flags references to unknown lexemes and sentences', () => {
    const c = clone(world())
    lesson(c).exercises[0].distractors = ['goodbye', 'please', 'nope']
    lesson(c).exercises.push({
      type: 'type_translation',
      sentence: 'ghost',
      distractors: [],
      payload: { direction: 'source_to_target' },
      difficulty: 1,
      sort: 3,
    })
    expect(codes(errorsOf(c))).toEqual(
      expect.arrayContaining(['unknown-lexeme', 'unknown-sentence']),
    )
  })

  it('requires a usable form in the source and the target language (dialect-aware)', () => {
    const c = clone(world())
    c.lexemes[4].forms.en = [{ lemma: 'dog', dialect: 'en-US' }] // course wants en-GB
    expect(codes(errorsOf(c))).toContain('missing-form')
  })

  it('accepts a neutral form next to a dialect-specific one', () => {
    const c = clone(world())
    c.lexemes[4].forms.en = [{ lemma: 'dog' }, { lemma: 'doggo', dialect: 'en-US' }]
    expect(codes(errorsOf(c))).not.toContain('missing-form')
  })

  it('flags text in the wrong language', () => {
    const c = clone(world())
    c.sentences[0].texts.en[0].text = '¿Yes, please?'
    expect(codes(errorsOf(c))).toContain('foreign-script')
  })

  it('requires gender and article for Spanish nouns', () => {
    const c = clone(world())
    delete c.lexemes[4].forms.es[0].article
    expect(codes(errorsOf(c))).toContain('noun-grammar')
  })

  it('flags two lexemes sharing a lemma unless both carry a note (home/house -> casa)', () => {
    const c = clone(world())
    c.lexemes.push({
      ...noun('home', 'home', 'casa', 'la', 'f', ['building']),
      file: 'lexicon/a.json',
    })
    lesson(c).introduces.push('home')
    expect(codes(errorsOf(c))).toContain('lemma-collision')
    c.lexemes.find((l) => l.slug === 'home').forms.es[0].note = 'el lugar donde vives'
    c.lexemes.find((l) => l.slug === 'house').forms.es[0].note = 'el edificio'
    expect(codes(errorsOf(c))).not.toContain('lemma-collision')
  })

  it('requires exactly three distractors for choice exercises', () => {
    const c = clone(world())
    lesson(c).exercises[0].distractors = ['goodbye', 'please']
    expect(codes(errorsOf(c))).toContain('distractor-count')
  })

  it('rejects distractors of another part of speech ("hola" vs "I need to drink")', () => {
    const c = clone(world())
    lesson(c).exercises[0].distractors = ['goodbye', 'please', 'dog']
    expect(codes(errorsOf(c))).toContain('distractor-pos')
  })

  it('rejects distractors not introduced yet (no random words from other lessons)', () => {
    const c = clone(world())
    lesson(c).introduces = lesson(c).introduces.filter((s) => s !== 'bird')
    expect(codes(errorsOf(c))).toContain('distractor-not-introduced')
  })

  it('rejects duplicate or synonymous options (la casa / casa)', () => {
    const c = clone(world())
    c.lexemes.push({
      ...noun('home', 'home', 'casa', 'la', 'f', ['building']),
      file: 'lexicon/a.json',
    })
    lesson(c).introduces.push('home')
    lesson(c).exercises[1] = {
      ...choice('house', ['home', 'cat', 'dog'], 'listen_choice'),
      sort: 2,
    }
    expect(codes(errorsOf(c))).toContain('duplicate-option')
  })

  it('requires a sentence for sentence-based exercises', () => {
    const c = clone(world())
    lesson(c).exercises.push({
      type: 'listen_type',
      distractors: [],
      payload: {},
      difficulty: 1,
      sort: 3,
    })
    expect(codes(errorsOf(c))).toContain('missing-sentence')
  })

  describe('word_bank', () => {
    const bank = (extra) => ({
      type: 'word_bank',
      sentence: 'coffee-please',
      distractors: [],
      difficulty: 1,
      sort: 3,
      payload: { extra_tokens: { en: extra } },
    })
    it('accepts lowercase extra tokens that are not in the sentence', () => {
      const c = clone(world())
      lesson(c).exercises.push(bank(['tea', 'sorry']))
      expect(errorsOf(c)).toEqual([])
    })
    it('rejects extra tokens that already occur in the sentence', () => {
      const c = clone(world())
      lesson(c).exercises.push(bank(['coffee']))
      expect(codes(errorsOf(c))).toContain('bank-extra-token')
    })
    it('rejects capitalised extra tokens (they would reveal the first word)', () => {
      const c = clone(world())
      lesson(c).exercises.push(bank(['Tea']))
      expect(codes(errorsOf(c))).toContain('bank-extra-token')
    })
  })

  describe('fill_blank', () => {
    const blank = (over = {}) => ({
      type: 'fill_blank',
      sentence: 'coffee-please',
      subject: 'please',
      distractors: ['hello', 'goodbye', 'thank-you'],
      blank_slot: 'polite-marker',
      payload: { blank_token_index: 5 },
      difficulty: 1,
      sort: 3,
      ...over,
    })
    it('accepts an unambiguous blank', () => {
      const c = clone(world())
      lesson(c).exercises.push(blank())
      expect(errorsOf(c)).toEqual([])
    })
    it('flags a blank where a distractor also fits ("Quiero ___" -> agua / café)', () => {
      const c = clone(world())
      c.lexemes.find((l) => l.slug === 'thank-you').tags.push('polite-marker')
      lesson(c).exercises.push(blank())
      expect(codes(errorsOf(c))).toContain('ambiguous-blank')
    })
    it('flags an answer that does not carry the slot tag', () => {
      const c = clone(world())
      lesson(c).exercises.push(blank({ blank_slot: 'gratitude' }))
      expect(codes(errorsOf(c))).toContain('answer-not-in-slot')
    })
    it('flags a blank index that does not point at the answer', () => {
      const c = clone(world())
      lesson(c).exercises.push(blank({ payload: { blank_token_index: 2 } }))
      expect(codes(errorsOf(c))).toContain('blank-answer-mismatch')
    })
    it('requires a blank_slot', () => {
      const c = clone(world())
      const x = blank()
      delete x.blank_slot
      lesson(c).exercises.push(x)
      expect(codes(errorsOf(c))).toContain('missing-blank-slot')
    })
  })

  it('requires titles in the course source language', () => {
    const c = clone(world())
    lesson(c).title = { pl: 'Cześć' }
    expect(codes(errorsOf(c))).toContain('missing-title')
  })

  describe('warnings', () => {
    it('warns about a lexeme without an example sentence', () => {
      const c = clone(world())
      expect(
        lintContent(c).filter((i) => i.severity === 'warning' && i.code === 'no-example-sentence')
          .length,
      ).toBeGreaterThan(0)
    })
    it('warns about a lexeme introduced but never practised', () => {
      const c = clone(world())
      lesson(c).introduces.push('bird')
      lesson(c).exercises[1].distractors = ['cat', 'house', 'hello']
      expect(
        lintContent(c).some(
          (i) => i.code === 'introduced-not-practised' && i.message.includes('"bird"'),
        ),
      ).toBe(true)
    })
    it('warns about short lessons and low variety', () => {
      const issues = lintContent(world())
      expect(codes(issues)).toEqual(expect.arrayContaining(['lesson-size', 'lesson-variety']))
    })
  })
})
