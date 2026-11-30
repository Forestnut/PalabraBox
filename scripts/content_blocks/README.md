# content_blocks — FROZEN (legacy)

These JSON blocks and `scripts/generate-sql.mjs` produced the current production
content (ES→EN, mixed direction). They are **frozen**: do not edit them and do not
add new blocks. They are replaced in Stage 1 of [ROADMAP.md](../../ROADMAP.md) by a
language-agnostic content pipeline (`content/` + `content:lint` + `content:sync`).

Note: the production database additionally contains the P3 correction
(`supabase/migrations/20261130185926_p3_repair_fill_blank_word_order.sql`), which is
**not** reflected in these blocks — the migrations, not the blocks, are the source of
truth for what is live.
