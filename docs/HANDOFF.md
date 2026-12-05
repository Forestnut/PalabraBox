# HANDOFF — read this first when starting a new session

> Updated 2026-12-01 (stage 3.1 first cut: the app plays the v2 course). Older handoff = git history. Master plan: [`ROADMAP.md`](../ROADMAP.md).
> Language with the owner: **Polish**. Code, DB names, commits, technical docs: **English**.

## Who and what

PalabraBox: a free, cartoon-minimalist language-learning PWA (React 19, Vite, TS, Tailwind 4, Supabase, Vercel Hobby) with the mascot
**Boxik**. Goal: a polished Duolingo-class app. First course **ES→EN** (Spanish speakers learn English; `es-ES` source, `en-GB` target),
architecture is a 3×3 matrix (es/en/pl). The owner is not a language expert and trusts the agent's engineering and content decisions
(does spot checks, wants visible progress). **Everything must stay 100% free.** Owner decisions: top of `ROADMAP.md`; product rules: `CLAUDE.md`.

## State (verify first — it may have moved)

- Stage 0 done (repo = production). Stage 1.1 done: schema v2 (languages/courses/units/lessons/lexemes/forms/
  sentences/explanations/exercises + RPCs `get_course_tree`, `get_lesson`, RLS: only `beta`/`live` courses readable).
  **It is applied on production** (the Supabase↔GitHub integration deploys `supabase/migrations` after a merge to
  `main`; verified by structural fingerprints identical to a local rebuild).
- Stage 1.2 done: content pipeline `scripts/content/*` (JSON in `content/`, zod schema, pedagogical linter, idempotent SQL
  sync builder, CLI `content:lint|build|sync`). Guide: `docs/CONTENT_GUIDE.md`.
- Stage 3.1 first cut (branch `claude/project-thread-un9vhg`): the app plays the v2 course. `src/course/` = zod-validated
  RPC client (`api.ts`), exercise view models (`exercises.ts`, language rules mirror `scripts/content/lint.mjs`),
  answer grading (`text.ts`: accents/typos), lesson reducer (`lessonMachine.ts`), path unlocking, UI strings per
  `ui_lang` (`strings.ts`). Screens `/learn` (CoursePath) and `/lesson/:lessonId` (LessonScreen); "JUGAR" opens `/learn`.
  Lesson progress is local (`store/courseProgressStore.ts`) until stage 2. Legacy screens still exist until the legacy drop.
- Owner's order of work (2026-12-01): 3.1 lesson engine (merged) → stage 2 accounts/guest (in progress, PR #25) → A2 content (units 9–16).
- Stage 2 so far (PR #25): migration `20261201220000_user_schema.sql` (profiles, enrollments, lesson_progress, daily_activity, wallet_ledger, `complete_lesson` RPC, pgTAP `04_user_schema`); `src/auth/` (`AuthProvider`, pure `authActions`, `useProgressSync`), `src/course/progressSync.ts`, `SaveProgressSheet`. Guests have NO Supabase account (owner decision 2026-12-02): they play public content with the anon key and keep progress in localStorage; sign-in (Google / magic link) creates the account and pushes the local progress. **Owner must set in the Supabase dashboard:** Google provider, redirect URLs, custom SMTP for magic links (anonymous sign-ins stay OFF). Not done yet: profile screen, offline retry queue, applying the migration to production (not verified against real Supabase).
- Stage 2 profile (PR #26, merged): `/profile` (name, daily goal, JSON export, `delete_my_account` RPC, sign out). Not done: UI language choice (nothing consumes `profiles.ui_lang` yet), offline retry queue.
- Practice your mistakes (`/practice`, `src/course/practice.ts`, store `src/store/mistakesStore.ts`): first-try misses from lessons come back as a synthetic lesson with no hearts; only first-try-correct answers clear a mistake. Signed-in accounts sync it through `sync_mistakes` (`src/course/mistakesSync.ts`, hook `useMistakesSync`, table `practice_mistakes` with `cleared_at` tombstones so a fix beats an older copy on another device); guests keep it local.
- Flashcards (`/cards`, rebuilt on schema v2): deck = lexemes from lessons the learner finished (`src/cards/deck.ts`, via `get_lesson`), FSRS-5 scheduler (default weights, stability+difficulty per card, `box` kept as a coarse bucket) in `src/cards/srs.ts`, state in the local `cardsStore` (cleared on sign-out). Signed-in accounts sync it through `sync_cards` (`src/cards/cardsSync.ts`, hook `useCardsSync`); guests keep it local. The scheduler runs on the client; the server only stores state (migration 20261205120000 adds stability/difficulty). Legacy `FlashCard`/`useWords` are now unused and go with the legacy drop.
- A2 content (ROADMAP 1.3), in progress: all units 9–16 written (can & requests, right now, yesterday, last weekend, plans & travel, comparing, experiences, advice & rules with the A2 checkpoint lesson), lint-strict clean (plan in `docs/CURRICULUM.md`). Authoring helper: `scripts/content/authoring/lib.py`; generators live only in the author's scratch space, the JSON in `content/` is the source of truth. New unit icons need a mapping in `src/course/unitIcons.ts` (fallback is a star). Language second pass and owner spot check are still pending for A2.
- Verified results + owner test tools (branch `claude/project-thread-un9vhg`, migration `20261203090000_verified_lesson_results.sql`): `complete_lesson(lesson, answers)` now grades the learner's first answers on the server against stored content (SQL helpers `pb_*` mirror `src/course/text.ts`; keep them in step, pgTAP `07_verified_results`). A client can no longer claim a score. Limit: the lesson payload still ships the answers (offline play), so a determined user can submit correct ones; payout is capped per lesson. Guests' progress is imported with `import_guest_progress` (stamps, no coins). Admin tools: `profiles.is_admin` (no client write grant), `admin_complete_lesson/unit`, `admin_reset_my_progress`; UI only for admins (`src/admin/`, `AdminLessonBar`, unit button + reset on `/learn`, locked lessons openable). Enable once in the SQL editor: `update public.profiles set role = 'admin' where id = (select id from auth.users where email = '<owner e-mail>')`; switch off: `update public.profiles set role = 'user'`. Rollout gap: old clients calling the old `complete_lesson` payload fail until they reload (progress stays local).
- Roles + admin panel (migration `20261203120000_user_roles_admin_panel.sql`): `profiles.role` (`app_role` enum user|admin) replaces `is_admin`; view `public.admin_users` (e-mail, name, role, providers, dates, lessons, Boxcoins) for the Table Editor, closed to API roles; `admin_list_users()` / `admin_set_role()` for the in-app `/admin` panel (`src/pages/AdminPanel.tsx`, link on the menu for admins; nobody can change their own role). Extend the panel by adding cards under the Tools section; every capability needs its own `pb_require_admin()` function in the database.
- Content reaches prod through `.github/workflows/content-sync.yml` (secret `SUPABASE_DB_URL` is set; units 1–5 were
  live on 2026-12-01, units 6–8 arrive with PR #23).
- In progress: stage 1.3 — course ES→EN A1→A2 (`docs/CURRICULUM.md`). Done and lint-clean: units 1–4 (greetings, to be, things, family & have). Next: units 5–8 (A1), then A2 (9–16). Generator scripts for units live only in the author's scratch space; write units as JSON in `content/` (helpers: see existing files), run `npm run content:lint`.

## Workflow rules

- Work on the branch your session is restricted to (it changes per session: `claude/quirky-hypatia-eb40n7`,
  later `claude/project-thread-un9vhg`); after a merge, fast-forward it to `main`.
  Conventional Commits, atomic, end with the Co-Authored-By/Claude-Session trailers the harness gives.
- Open PRs against `main` when a chunk is done (the owner allowed it); watch them (`subscribe_pr_activity`). The Codex bot
  reviews PRs: verify its findings, fix with a test first, reply on the thread (with the Claude Code footer), resolve it.
- Before every commit: `npm run format:check && npm run lint && npm run typecheck && npm run test && npm run build &&
npm run content:lint`; DB changes also `npm run db:test`.
- TDD for code/SQL (skill `superpowers:test-driven-development`); mutation-check important tests.
- **Prod DB changes only as migration files in the repo.** Never apply SQL by hand/MCP first (that caused the old drift).
- No new npm packages without owner approval (candidates waiting: `yaml`, `lucide-react`, `i18next`, `ts-fsrs`).

## Sandbox recipes (the cloud container)

- Supabase MCP project id: `vdfgmujjkyhirlfwycwe` (PalabraBox). Free plan: **no branching**; use local Postgres for tests.
- Environment `palabrabox` allows the Supabase REST host. Direct DB (`db.*.supabase.co`) and prod `psql` are **not** reachable.
- Local DB tests need Postgres 16 + pgTAP: `apt-get update && apt-get install -y postgresql-16-pgtap`, then as user
  `postgres`: `initdb -D /var/tmp/pbpg/data -A trust`, `pg_ctl ... -o '-p 54399 -k /tmp' start`
  (root cannot run Postgres; data dir must be outside `/tmp/claude-*`). Run
  `PGHOST=/tmp PGPORT=54399 PGUSER=postgres npm run db:test`. Docker is not available.
- Visual QA without prod access: sync content into the local Postgres (`pb_rebuild_db pb_dev` from
  `scripts/db/lib.sh`, then `content:sync --target local`), run `vite` with a `.env.local` pointing at the real project
  URL, and in Playwright `page.route('**/rest/v1/**')` answer `courses`/`rpc/get_*` by running the same SQL via `psql`
  (`set role anon` first). The sandbox cannot reach `*.supabase.co`.
- Large MCP results land in `~/.claude/projects/.../tool-results/*.txt` — parse with Python instead of re-reading.
- `psql -c "a; b"` runs one transaction: pass several `-c` flags when a statement cannot run in a transaction (CREATE DATABASE).
- `ubuntu-latest` on GitHub has no `postgresql-16` package: the CI db job is pinned to `ubuntu-24.04`.

## Next steps

1. Stage 1.3: write the course per `docs/CURRICULUM.md` (unit by unit, lint strict, owner spot-checks, then `beta`→`live`).
2. Stage 2 (auth + guest mode + profiles), stage 3 (lesson engine, new exercise types, SRS flashcards, switch the app to v2,
   drop legacy tables), stage 4 (UI refresh, i18n, lucide, Boxik states, gamification: Taśma/Boxcoins/Pieczątki, lives stay),
   stage 5 (e2e, hardening, docs). Details and acceptance criteria: `ROADMAP.md`.
3. Open owner topics: add `SUPABASE_DB_URL` secret; approve packages; the old production content (legacy tables) is to be dropped
   when the app switches to v2.
