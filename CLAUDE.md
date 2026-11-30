# PalabraBox — Product & Engineering Guidelines

## Vision
PalabraBox is a playful, cartoon-minimalist language learning PWA (React, Vite, Tailwind CSS, Supabase) featuring our mascot **Boxik** (a friendly cardboard box).
Goal: Transform it from an MVP prototype into a polished, responsive, pedagogically solid app inspired by the best parts of Duolingo, Quizlet, and SpanishDictionary — without feeling like generic AI slop.

## Core Architecture & Language Matrix
- **Target matrix:** Scalable 3x3 language system (**Spanish, English, Polish** — learning any of the 3 from any of the 3).
- **Current priority:** Polish the **Spanish for English speakers** (EN -> ES) course first to gold standard, while designing the DB schema, i18n, and content pipeline so adding PL/EN/ES pairs requires zero structural refactoring.
- **No hardcoded strings or mixed languages:** UI language (`ui_lang`), source language (`source_lang`), and target language (`target_lang`) must be strictly separated in both code and Supabase.

## Database (Supabase) & Auth
- Audit and clean up the existing Supabase schema, data, RLS policies, and migrations.
- Fix broken/mixed-language questions, nonsense distractors, and bare flashcards.
- **Auth:** Implement Supabase Auth (Google OAuth + Email/Magic Link) with a seamless **Guest Mode** (localStorage progress that can be synced/migrated to an account upon sign-up).

## Pedagogy & Learning Experience
- Combine **micro-lessons** (Boxik explains a rule/phrase briefly before testing) with **diverse, interactive exercise types** (e.g., listening, sentence building/word bank, matching pairs, fill-in-the-blank with smart distractors, flashcards with example sentences + SRS/mastery tracking, speaking/pronunciation optional).
- Every distractor must be contextually relevant (same part of speech or common mistake), never random words from other lessons.

## UI/UX, Visuals & Gamification
- **Aesthetic:** Clean cartoon-minimalism. Keep the warmth and clarity of Boxik, add life without visual clutter.
- **Icons & Graphics:** Replace all raw emojis (locks, flags, icons) with a consistent icon library (`lucide-react`) and custom SVGs for Boxik's emotional states (happy, thinking, cheering, sad, sleeping).
- **Motion:** Use `framer-motion` (or CSS micro-interactions) for card flips, button presses, progress fills, streak celebrations, and Boxik reactions.
- **Thematic Gamification:** Replace generic "XP/lightning" with Boxik-themed mechanics (e.g., **Packing Tape / Taśma** for streaks/combo, **Mini-Boxes / Boxiki** or **Stamps / Pieczątki** for mastery/currency).
- **Responsiveness:** Must feel native on **mobile, tablet, laptop, and wide desktop** (no giant empty whitespace on desktop; proper max-width containers and adaptive grids).

## Agent Workflow Rules
- Always work on feature branches (`feat/...`, `fix/...`, `refactor/...`) with clean, atomic commits. Open PRs or summarize changes clearly.
- Use available tools (Supabase MCP/CLI, browser/Playwright for visual & responsive QA, linter, typecheck) to verify your own work before finishing a task.
- Ask clarifying questions only when a product decision is genuinely ambiguous; otherwise, make strong, well-reasoned engineering choices and document them.
