// Trimmed real output of get_lesson('hello-goodbye', 'es') and one fill_blank from production
// (2026-12-01). Used by the engine tests; keep it in the RPC's shape.

const form = (lemma: string, extra: Record<string, string | null> = {}) => ({
  lemma,
  article: null,
  gender: null,
  plural: null,
  ipa: null,
  audio_path: null,
  dialect: null,
  ...extra,
})

const lex = (slug: string, role: string, en: string, es: string, pos = 'interjection') => ({
  id: `lx-${slug}`,
  slug,
  pos,
  cefr: 'A1',
  illustration_key: null,
  role,
  forms: { en: form(en), es: form(es) },
})

const sentence = (id: string, en: string, es: string, enVariants: string[] = []) => ({
  id,
  cefr: 'A1',
  texts: {
    en: { text: en, dialect: null, audio_path: null, accepted_variants: enVariants },
    es: { text: es, dialect: null, audio_path: null, accepted_variants: [] },
  },
})

export const lessonFixture = {
  id: 'lesson-1',
  kind: 'learn',
  slug: 'hello-goodbye',
  title: 'Hola y adiós',
  unit_id: 'unit-1',
  course: {
    id: 'course-1',
    slug: 'es-en',
    source_lang: 'es',
    target_lang: 'en',
    source_dialect: 'es-ES',
    target_dialect: 'en-GB',
  },
  explanations: [
    {
      id: 'ex-1',
      kind: 'pronunciation',
      sort: 1,
      title: 'La h inglesa sí suena',
      body_md: 'En español la *h* es muda, pero en inglés se pronuncia.',
      examples: [{ source: 'Hola.', target: 'Hello. /həˈləʊ/' }],
      boxik_mood: 'thinking',
    },
  ],
  exercises: [
    {
      id: 'tc-s2t',
      sort: 1,
      type: 'translate_choice',
      difficulty: 1,
      payload: { direction: 'source_to_target' },
      sentence: null,
      lexemes: [
        lex('hello', 'subject', 'hello', 'hola'),
        lex('goodbye', 'distractor', 'goodbye', 'adiós'),
        lex('please', 'distractor', 'please', 'por favor'),
        lex('sorry', 'distractor', 'sorry', 'lo siento'),
      ],
    },
    {
      id: 'tc-t2s',
      sort: 2,
      type: 'translate_choice',
      difficulty: 1,
      payload: { direction: 'target_to_source' },
      sentence: null,
      lexemes: [
        lex('sorry', 'subject', 'sorry', 'lo siento'),
        lex('please', 'distractor', 'please', 'por favor'),
        lex('thank-you', 'distractor', 'thank you', 'gracias'),
        lex('yes', 'distractor', 'yes', 'sí'),
      ],
    },
    {
      id: 'lc',
      sort: 3,
      type: 'listen_choice',
      difficulty: 1,
      payload: {},
      sentence: null,
      lexemes: [
        lex('goodbye', 'subject', 'goodbye', 'adiós'),
        lex('hello', 'distractor', 'hello', 'hola'),
        lex('no', 'distractor', 'no', 'no'),
        lex('yes', 'distractor', 'yes', 'sí'),
      ],
    },
    {
      id: 'wb',
      sort: 4,
      type: 'word_bank',
      difficulty: 1,
      payload: { extra_tokens: { en: ['thanks', 'many'] } },
      sentence: sentence('s-tyvm', 'Thank you very much.', 'Muchas gracias.', [
        'Thanks very much.',
        'Thanks a lot.',
      ]),
      lexemes: [],
    },
    {
      id: 'tt',
      sort: 5,
      type: 'type_translation',
      difficulty: 1,
      payload: { direction: 'source_to_target' },
      sentence: sentence('s-yp', 'Yes, please.', 'Sí, por favor.'),
      lexemes: [],
    },
    {
      id: 'lt',
      sort: 6,
      type: 'listen_type',
      difficulty: 1,
      payload: {},
      sentence: sentence('s-nty', 'No, thank you.', 'No, gracias.', ['No, thanks.']),
      lexemes: [],
    },
    {
      id: 'fb',
      sort: 7,
      type: 'fill_blank',
      difficulty: 1,
      payload: { blank_token_index: 1 },
      sentence: sentence('s-iah', 'I am happy.', 'Estoy contento.', ["I'm happy."]),
      lexemes: [
        lex('am', 'blank_answer', 'am', 'soy / estoy', 'verb'),
        lex('are', 'distractor', 'are', 'eres / estás', 'verb'),
        lex('be', 'distractor', 'be', 'ser / estar', 'verb'),
        lex('is', 'distractor', 'is', 'es / está', 'verb'),
      ],
    },
  ],
}
