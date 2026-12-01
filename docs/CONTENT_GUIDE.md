# Content guide

How course content is written, checked and delivered to the database. Content lives in the repository as
JSON; the database tables of [schema v2](DATABASE.md) are a build artefact of it. Never edit content rows by
hand in Supabase — change the files and sync.

## Layout

```
content/
  lexicon/*.json                    language-neutral lexemes with per-language forms
  sentences/*.json                  sentences with per-language texts
  courses/<source>-<target>/
    course.json                     languages, dialects, status, titles
    units/NN-name.json              units -> lessons -> explanations + exercises (file name order = unit order)
```

`sort` numbers are never written by hand: units follow the file name order, lessons/exercises/explanations
their position in the array. Files are validated by `scripts/content/schema.mjs` (unknown keys are errors, so
typos cannot pass silently).

## The pedagogical rules (`npm run content:lint`)

Each rule exists because of a real defect in the old content (ROADMAP.md, A3.3). Errors block CI; warnings
are errors in `--strict` mode, which CI uses.

| Rule                                                                                                           | Why                                                        |
| -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `distractor-count` — exactly 3 distractors per choice exercise                                                 | consistent difficulty                                      |
| `distractor-pos` — a distractor has the same part of speech as the answer                                      | "hola" vs "I need to drink" is guessable by shape          |
| `distractor-not-introduced` — only words from this or earlier lessons                                          | no random words from other lessons                         |
| `duplicate-option` — options never look identical (la casa / casa)                                             | two correct-looking answers                                |
| `ambiguous-blank` / `answer-not-in-slot` — a `fill_blank` has a `blank_slot`                                   | "Quiero ___" must not accept agua **and** café             |
| `blank-answer-mismatch` — `blank_token_index` points at the answer                                             | the blank and the answer must agree                        |
| `bank-extra-token` — extra word-bank tokens are lowercase and not in the sentence                              | capital letters and punctuation reveal the first/last word |
| `lemma-collision` — two lexemes sharing a lemma need a `note` each                                             | house/home → casa                                          |
| `missing-form` / `missing-sentence-text` — usable text in both course languages (dialect-aware)                | no half-translated content                                 |
| `noun-grammar` — Spanish nouns need gender and article, Polish nouns a gender                                  | flashcards must teach el/la                                |
| `foreign-script` — no ¿ ¡ ñ in English, no Polish letters in Spanish, …                                        | mixed languages                                            |
| `missing-title` — titles/explanations exist in the course source language                                      | the UI language of a course                                |
| warnings: `no-example-sentence`, `introduced-not-practised`, `lesson-size` (8–15), `lesson-variety` (3+ types) | lesson quality                                             |

### How the blank rule works

Give every lexeme semantic `tags` (e.g. `drink`, `polite-marker`). A `fill_blank` declares `blank_slot`: the tag
the blank requires. The answer must carry it and **no distractor may** — so adding a second word that also
fits the blank is a lint error instead of a learner being punished for a correct answer. Tag honestly: if a
distractor could fit the sentence, give it the tag.

## Commands

```bash
npm run content:lint                     # validate + lint (strict: warnings fail)
npm run content:build                    # writes content/.build/sync.sql (git-ignored)
npm run content:sync -- --target local --dry-run   # preview: runs in a transaction, rolls back, prints row counts
npm run content:sync -- --target local             # local Supabase (PB_LOCAL_DB_URL or 127.0.0.1:54322)
SUPABASE_DB_URL=postgresql://… npm run content:sync -- --target prod --yes
npm run db:test                          # pgTAP + the content sync integration test (needs local Postgres + pgTAP)
```

`sync` is idempotent (deterministic UUIDv5 ids, rows are only updated when a value changed) and **prunes**
rows that are no longer in the files (`--no-prune` to keep them). It never writes `audio_path`, which is
managed outside the repository. Production needs `SUPABASE_DB_URL` in your environment (never commit it) and
an explicit `--yes`; always run `--dry-run` first.

## Adding a course

1. `content/courses/<source>-<target>/course.json` with `status: "draft"`.
2. Lexemes/sentences for both languages (reuse existing lexemes — a lexeme is language-neutral).
3. Units with lessons: 1–3 Boxik explanations, then 8–15 exercises of at least 3 types.
4. `npm run content:lint`, then a dry-run sync, then `beta`, then (after review) `live`.

## Authoring helpers

`scripts/content/authoring/lib.py` contains small Python helpers (`lx`, `st`, `tc`, `lc`, `wb`, `tt`, `lt`, `fb`, `ex`, `lesson`, `unit`) that generate the JSON files; usage is in its docstring. They are optional: the JSON in `content/` is the source of truth.
