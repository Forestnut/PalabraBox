# HANDOFF — read this first when starting a new session

> Updated 2026-11-30 (end of stage 1.2 + prod rollout). Older handoff = git history. Master plan: [`ROADMAP.md`](../ROADMAP.md).
> Language with the owner: **Polish**. Code, DB names, commits, technical docs: **English**.

## Who/what

PalabraBox: free, cartoon-minimalist language-learning PWA (React 19, Vite, TS, Tailwind 4, Supabase, Vercel Hobby),
mascot **Boxik**. Goal: a polished Duolingo-class app. First course: **ES→EN** (Spanish speakers learn English,
`es-ES` source, `en-GB` target); architecture is a 3×3 matrix (es/en/pl). The owner is not a language expert and
trusts the agent's engineering and content decisions (does spot checks). **Everything must stay 100% free.**
Owner's decisions are listed at the top of `ROADMAP.md`; `CLAUDE.md` holds the standing product rules.

## State (all merged to `main` via PR #20 unless noted)

- Stage 0 done (repo = production). Stage 1.1 done: schema v2 (languages/courses/units/lessons/lexemes/forms/
  sentences/explanations/exercises + RPCs `get_course_tree`, `get_lesson`, RLS: only `beta`/`live` courses readable).
  **It is applied on production** (the Supabase↔GitHub integration deploys `supabase/migrations` after a merge to
  `main`; verified by structural fingerprints identical to a local rebuild).
- Stage 1.2 done: content pipeline `scripts/content/*` (JSON in `content/`, zod schema, pedagogical linter, idempotent SQL
  sync builder, CLI `content:lint|build|sync`). Guide: `docs/CONTENT_GUIDE.md`.
- The app (`src/`) still reads the **legacy** tables; v2 is not used by the UI yet (that is stage 3).
- Production content (v2) is synced by `.github/workflows/content-sync.yml` on every merge to `main` that touches `content/` (secret `SUPABASE_DB_URL` is set; first sync done: 92 lexemes, 177 exercises, course `beta`).
- In progress: stage 1.3 — course ES→EN A1→A2 (`docs/CURRICULUM.md`). Done and lint-clean: units 1–8 = **all of A1** (greetings, to be, things, family & have, my day, food & drink, places & directions, numbers/age/money/clothes). Units 1–5 are in production (beta); 6–8 reach production when the PR with them is merged. Next: independent second-pass review of the Spanish/English (see CURRICULUM quality gate), owner spot check, then A2 (units 9–16). Generator scripts for units live only in the author's scratch space; write units as JSON in `content/` (helpers: see existing files), run `npm run content:lint`.

## Workflow rules

- Work on branch `claude/quirky-hypatia-eb40n7` (session-restricted); after a merge, fast-forward it to `main`.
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
