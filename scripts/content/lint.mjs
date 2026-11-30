// Pedagogical linter for the language-matrix content (see schema.mjs for the file layout).
//
// Every rule exists because of a concrete defect found in the production audit (ROADMAP.md, A3.3):
//   ambiguous blanks ("Quiero ___" -> agua / café), random distractors from other parts of speech
//   or lessons, synonymous options (la casa / casa), colliding translations (house/home -> casa),
//   mixed languages, punctuation/capital-letter hints in word banks, missing grammar data.
//
// lintContent(content) is pure: it returns [{ severity: 'error'|'warning', code, where, message }].

import { foreignScriptIssue, normalizeText, tokenize } from './text.mjs'

const CHOICE_TYPES = new Set(['translate_choice', 'picture_choice', 'listen_choice'])
const SENTENCE_TYPES = new Set(['word_bank', 'type_translation', 'listen_type', 'fill_blank'])
const DISTRACTORS = 3

/** Form/text for a language: exact dialect first, then the dialect-neutral one, never "anything". */
function pick(items, dialect) {
  if (!items?.length) return null
  return (
    (dialect && items.find((i) => i.dialect === dialect)) || items.find((i) => !i.dialect) || null
  )
}

function wantedDialect(course, lang) {
  if (lang === course.source_lang) return course.source_dialect
  if (lang === course.target_lang) return course.target_dialect
  return undefined
}

export function lintContent(content) {
  const issues = []
  const add = (severity, code, where, message) => issues.push({ severity, code, where, message })
  const error = (code, where, message) => add('error', code, where, message)
  const warn = (code, where, message) => add('warning', code, where, message)

  const lexemes = new Map(content.lexemes.map((l) => [l.slug, l]))
  const sentences = new Map(content.sentences.map((s) => [s.slug, s]))

  // ---------------------------------------------------------------- global checks
  const sentenceLexemeSlugs = new Set()
  for (const lx of content.lexemes) {
    for (const [lang, forms] of Object.entries(lx.forms)) {
      for (const f of forms) {
        const where = `${lx.file} › lexeme "${lx.slug}" (${lang})`
        const bad = foreignScriptIssue(f.lemma, lang)
        if (bad) error('foreign-script', where, `lemma "${f.lemma}" ${bad}`)
        if (lx.pos === 'noun' && (lang === 'es' || lang === 'pl') && !f.gender) {
          error('noun-grammar', where, `noun "${f.lemma}" needs a gender`)
        }
        if (lx.pos === 'noun' && lang === 'es' && !f.article) {
          error('noun-grammar', where, `noun "${f.lemma}" needs an article (el/la)`)
        }
      }
    }
  }
  for (const s of content.sentences) {
    for (const slug of s.lexemes) {
      sentenceLexemeSlugs.add(slug)
      if (!lexemes.has(slug))
        error('unknown-lexeme', `${s.file} › sentence "${s.slug}"`, `unknown lexeme "${slug}"`)
    }
    for (const [lang, texts] of Object.entries(s.texts)) {
      for (const t of texts) {
        const where = `${s.file} › sentence "${s.slug}" (${lang})`
        for (const value of [t.text, ...t.variants]) {
          const bad = foreignScriptIssue(value, lang)
          if (bad) error('foreign-script', where, `"${value}" ${bad}`)
        }
      }
    }
  }

  // ---------------------------------------------------------------- per course
  for (const course of content.courses) {
    const { source_lang: src, target_lang: tgt } = course
    const srcDialect = wantedDialect(course, src)
    const tgtDialect = wantedDialect(course, tgt)
    const form = (slug, lang) => pick(lexemes.get(slug)?.forms[lang], wantedDialect(course, lang))
    const needTitle = (value, where, what) => {
      if (!value?.[src])
        error('missing-title', where, `${what} needs a "${src}" text (the course source language)`)
    }

    needTitle(course.title, course.file, 'course title')
    const introducedInCourse = new Set()
    const introducedSoFar = new Set()

    for (const unit of course.units) {
      needTitle(unit.title, unit.file, `unit "${unit.slug}" title`)
      for (const lesson of unit.lessons) {
        const lessonWhere = `${unit.file} › lesson "${lesson.slug}"`
        needTitle(lesson.title, lessonWhere, 'lesson title')
        for (const [i, e] of lesson.explanations.entries()) {
          needTitle(e.title, `${lessonWhere} explanation #${i + 1}`, 'explanation title')
          needTitle(e.body_md, `${lessonWhere} explanation #${i + 1}`, 'explanation body')
        }

        for (const slug of lesson.introduces) {
          if (!lexemes.has(slug))
            error('unknown-lexeme', lessonWhere, `introduces unknown lexeme "${slug}"`)
          introducedSoFar.add(slug)
          introducedInCourse.add(slug)
        }

        const usedInLesson = new Set()
        const types = new Set()

        for (const ex of lesson.exercises) {
          const where = `${lessonWhere} exercise #${ex.sort} (${ex.type})`
          types.add(ex.type)
          if (ex.subject) usedInLesson.add(ex.subject)
          for (const d of ex.distractors) usedInLesson.add(d)

          const checkLexeme = (slug, role) => {
            if (!lexemes.has(slug)) {
              error('unknown-lexeme', where, `${role} "${slug}" does not exist`)
              return false
            }
            if (!introducedSoFar.has(slug)) {
              error(
                role === 'subject' ? 'subject-not-introduced' : 'distractor-not-introduced',
                where,
                `${role} "${slug}" is not introduced yet — options may only use words learned so far`,
              )
            }
            return true
          }

          if (CHOICE_TYPES.has(ex.type) || ex.type === 'fill_blank') {
            if (!ex.subject) {
              error('missing-subject', where, 'needs a subject lexeme')
            } else if (checkLexeme(ex.subject, 'subject')) {
              const subject = lexemes.get(ex.subject)
              if (ex.distractors.length !== DISTRACTORS) {
                error(
                  'distractor-count',
                  where,
                  `needs exactly ${DISTRACTORS} distractors, has ${ex.distractors.length}`,
                )
              }
              for (const d of ex.distractors) {
                if (!checkLexeme(d, 'distractor')) continue
                if (d === ex.subject)
                  error('duplicate-option', where, `distractor "${d}" is the answer itself`)
                if (lexemes.get(d).pos !== subject.pos) {
                  error(
                    'distractor-pos',
                    where,
                    `distractor "${d}" is a ${lexemes.get(d).pos}, the answer "${ex.subject}" is a ${subject.pos}`,
                  )
                }
              }
              // options as the learner sees them
              if (CHOICE_TYPES.has(ex.type)) {
                const showSource =
                  ex.type === 'listen_choice' ||
                  (ex.type === 'translate_choice' && ex.payload.direction === 'target_to_source')
                const lang = showSource ? src : tgt
                const seen = new Map()
                for (const slug of [ex.subject, ...ex.distractors]) {
                  const f = form(slug, lang)
                  if (!f) continue
                  const key = normalizeText(f.lemma)
                  if (seen.has(key) && seen.get(key) !== slug) {
                    error(
                      'duplicate-option',
                      where,
                      `"${slug}" and "${seen.get(key)}" are both shown as "${f.lemma}" (${lang})`,
                    )
                  }
                  seen.set(key, slug)
                }
              }
            }
          }

          if (SENTENCE_TYPES.has(ex.type)) {
            if (!ex.sentence) {
              error('missing-sentence', where, 'needs a sentence')
            } else if (!sentences.has(ex.sentence)) {
              error('unknown-sentence', where, `sentence "${ex.sentence}" does not exist`)
            } else {
              const s = sentences.get(ex.sentence)
              const tgtText = pick(s.texts[tgt], tgtDialect)
              const srcText = pick(s.texts[src], srcDialect)
              if (!tgtText)
                error(
                  'missing-sentence-text',
                  where,
                  `sentence "${s.slug}" has no usable "${tgt}" text`,
                )
              if (!srcText)
                error(
                  'missing-sentence-text',
                  where,
                  `sentence "${s.slug}" has no usable "${src}" text`,
                )
              for (const slug of s.lexemes) usedInLesson.add(slug)

              if (ex.type === 'word_bank' && tgtText) {
                const extras = ex.payload.extra_tokens?.[tgt]
                if (!Array.isArray(extras)) {
                  error('bank-extra-token', where, `payload.extra_tokens.${tgt} must be an array`)
                } else {
                  const inSentence = new Set(tokenize(tgtText.text).map((t) => t.toLowerCase()))
                  for (const token of extras) {
                    if (inSentence.has(String(token).toLowerCase())) {
                      error(
                        'bank-extra-token',
                        where,
                        `extra token "${token}" already occurs in the sentence`,
                      )
                    }
                    if (token !== String(token).toLowerCase() && token !== 'I') {
                      error(
                        'bank-extra-token',
                        where,
                        `extra token "${token}" is capitalised — it would reveal the first word`,
                      )
                    }
                  }
                }
              }

              if (ex.type === 'fill_blank' && tgtText && ex.subject && lexemes.has(ex.subject)) {
                const idx = ex.payload.blank_token_index
                const tokens = tokenize(tgtText.text)
                const answer = form(ex.subject, tgt)
                if (typeof idx !== 'number' || idx < 0 || idx >= tokens.length) {
                  error(
                    'blank-answer-mismatch',
                    where,
                    `blank_token_index ${idx} is outside the sentence`,
                  )
                } else if (answer && normalizeText(tokens[idx]) !== normalizeText(answer.lemma)) {
                  error(
                    'blank-answer-mismatch',
                    where,
                    `token #${idx} is "${tokens[idx]}", the answer is "${answer.lemma}"`,
                  )
                }
                if (!ex.blank_slot) {
                  error(
                    'missing-blank-slot',
                    where,
                    'fill_blank needs a blank_slot tag (the semantic slot of the blank)',
                  )
                } else {
                  if (!lexemes.get(ex.subject).tags.includes(ex.blank_slot)) {
                    error(
                      'answer-not-in-slot',
                      where,
                      `answer "${ex.subject}" lacks the tag "${ex.blank_slot}"`,
                    )
                  }
                  for (const d of ex.distractors) {
                    if (lexemes.get(d)?.tags.includes(ex.blank_slot)) {
                      error(
                        'ambiguous-blank',
                        where,
                        `distractor "${d}" also fits the blank (tag "${ex.blank_slot}")`,
                      )
                    }
                  }
                }
              }
            }
          } else if (!CHOICE_TYPES.has(ex.type)) {
            warn('no-lint-rules', where, `no lint rules for exercise type "${ex.type}" yet`)
          }
        }

        if (lesson.kind === 'learn' || lesson.kind === 'practice') {
          const n = lesson.exercises.length
          if (n < 8 || n > 15) warn('lesson-size', lessonWhere, `has ${n} exercises (aim for 8–15)`)
          if (types.size < 3)
            warn(
              'lesson-variety',
              lessonWhere,
              `uses only ${types.size} exercise type(s) (aim for 3+)`,
            )
        }
        for (const slug of lesson.introduces) {
          if (!usedInLesson.has(slug)) {
            warn(
              'introduced-not-practised',
              lessonWhere,
              `"${slug}" is introduced but never used in an exercise`,
            )
          }
        }
      }
    }

    // forms in both course languages + colliding lemmas
    for (const lang of [src, tgt]) {
      const byLemma = new Map()
      for (const slug of introducedInCourse) {
        const lx = lexemes.get(slug)
        if (!lx) continue
        const f = form(slug, lang)
        if (!f) {
          const have =
            (lx.forms[lang] ?? []).map((x) => x.dialect ?? 'neutral').join(', ') || 'none'
          error(
            'missing-form',
            `${lx.file} › lexeme "${slug}"`,
            `no usable "${lang}" form for ${wantedDialect(course, lang) ?? 'the neutral dialect'} (has: ${have})`,
          )
          continue
        }
        const key = normalizeText(f.lemma)
        byLemma.set(key, [...(byLemma.get(key) ?? []), { slug, note: f.note }])
      }
      for (const [lemma, owners] of byLemma) {
        if (owners.length > 1 && !owners.every((o) => o.note)) {
          error(
            'lemma-collision',
            course.file,
            `"${lemma}" (${lang}) is the form of ${owners.map((o) => `"${o.slug}"`).join(' and ')} — add a "note" to each to tell them apart`,
          )
        }
      }
    }

    for (const slug of introducedInCourse) {
      if (lexemes.has(slug) && !sentenceLexemeSlugs.has(slug)) {
        warn('no-example-sentence', course.file, `lexeme "${slug}" has no example sentence`)
      }
    }
  }

  return issues
}
