#!/usr/bin/env bash
# Integration test of the content pipeline against a real Postgres: applies all migrations,
# syncs content/ and checks idempotence, reordering, pruning, dry run and the client RPCs.
#
#   PGHOST=/tmp PGPORT=54399 PGUSER=postgres scripts/db/test-content-sync.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
# shellcheck source=scripts/db/lib.sh
source scripts/db/lib.sh

DB=pb_sync
pb_rebuild_db "$DB"
export PB_LOCAL_DB_URL="postgresql://${PGUSER:-postgres}@/${DB}?host=${PGHOST:-/tmp}&port=${PGPORT:-5432}"
FIXTURE=scripts/db/fixtures/content # small frozen content set: assertions below do not change as the real course grows
SYNC="node scripts/content/cli.mjs sync --target local"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

failures=0
q() { psql -d "$DB" -At -c "$1"; }
check() { # name expected actual
  if [ "$2" = "$3" ]; then echo "ok - $1"; else echo "not ok - $1 (expected '$2', got '$3')"; failures=$((failures + 1)); fi
}
# Fingerprint of every content row incl. its xmin: unchanged rows keep the exact same value.
fingerprint() {
  q "select md5(string_agg(r, ',' order by r)) from (
       $(for t in lexemes lexeme_forms sentences sentence_texts sentence_lexemes courses course_translations units \
         unit_translations lessons lesson_translations explanations explanation_translations exercises exercise_lexemes; do
         printf "select '%s:' || x::text || x.xmin::text as r from public.%s x union all " "$t" "$t"; done) select 'end') s"
}

# 1. first sync
$SYNC --content "$FIXTURE" > "$TMP/sync1.out"
check "lexemes synced" 12 "$(q 'select count(*) from lexemes')"
check "lexeme forms synced" 24 "$(q 'select count(*) from lexeme_forms')"
check "sentences synced" 11 "$(q 'select count(*) from sentences')"
check "units synced" 1 "$(q 'select count(*) from units')"
check "lessons synced" 2 "$(q 'select count(*) from lessons')"
check "exercises synced" 20 "$(q 'select count(*) from exercises')"
check "course status is beta" beta "$(q "select status from courses where slug='es-en'")"
check "audio_path is never written" 0 "$(q 'select count(*) from lexeme_forms where audio_path is not null')"

# 2. idempotence: a second sync must not touch a single row
fp1=$(fingerprint)
$SYNC --content "$FIXTURE" > "$TMP/sync2.out"
check "second sync changes nothing (row fingerprints incl. xmin)" "$fp1" "$(fingerprint)"

# 3. client RPCs see the synced course as an anonymous user
check "get_lesson returns all exercises for anon" 10 \
  "$(q "set role anon; select jsonb_array_length(public.get_lesson(id, 'es')->'exercises') from public.lessons where slug='hello-goodbye'" | tail -n1)"
check "get_course_tree lists both lessons for anon" 2 \
  "$(q "set role anon; select jsonb_array_length(public.get_course_tree(id, 'es')->'units'->0->'lessons') from public.courses where slug='es-en'" | tail -n1)"

# 4. reordering lessons must not violate UNIQUE (unit_id, sort)
cp -r "$FIXTURE" "$TMP/content"
python3 - "$TMP/content/courses/es-en/units/01-greetings.json" <<'PY'
import json, sys
p = sys.argv[1]; d = json.load(open(p)); d['lessons'].reverse(); json.dump(d, open(p, 'w'), ensure_ascii=False)
PY
$SYNC --content "$TMP/content" > "$TMP/sync3.out"
check "lesson order follows the files after a swap" "good-morning-good-night" "$(q "select slug from lessons order by sort limit 1")"
check "no rows were left parked behind the sort shift" 0 "$(q 'select count(*) from lessons where sort > 1000')"

# 5. dry run rolls back, prune removes what left the content
python3 - "$TMP/content" <<'PY'
import json, sys, os
root = sys.argv[1]
unit = os.path.join(root, 'courses/es-en/units/01-greetings.json')
d = json.load(open(unit)); d['lessons'] = [l for l in d['lessons'] if l['slug'] == 'hello-goodbye']; json.dump(d, open(unit, 'w'), ensure_ascii=False)
lex = os.path.join(root, 'lexicon/greetings.json')
keep = {'hello', 'goodbye', 'yes', 'no', 'please', 'thank-you', 'sorry'}
d = [x for x in json.load(open(lex)) if x['slug'] in keep]; json.dump(d, open(lex, 'w'), ensure_ascii=False)
sen = os.path.join(root, 'sentences/greetings.json')
d = [x for x in json.load(open(sen)) if all(s in keep for s in x['lexemes'])]; json.dump(d, open(sen, 'w'), ensure_ascii=False)
PY
$SYNC --content "$TMP/content" --dry-run > "$TMP/sync4.out"
check "dry run leaves the database untouched" 2 "$(q 'select count(*) from lessons')"
$SYNC --content "$TMP/content" > "$TMP/sync5.out"
check "prune removed the dropped lesson" 1 "$(q 'select count(*) from lessons')"
check "prune removed its exercises" 10 "$(q 'select count(*) from exercises')"
check "prune removed lexemes that left the content" 7 "$(q 'select count(*) from lexemes')"
check "prune removed orphan sentences" 6 "$(q 'select count(*) from sentences')"

# 6. back to the full fixture
$SYNC --content "$FIXTURE" > "$TMP/sync6.out"
check "re-sync restores the dropped lesson" 2 "$(q 'select count(*) from lessons')"
expected_id=$(node -e "import('./scripts/content/ids.mjs').then(m => console.log(m.contentId('lesson', 'es-en/greetings/hello-goodbye')))")
check "lesson ids are the deterministic UUIDv5 of their slug path" "$expected_id" "$(q "select id from lessons where slug='hello-goodbye'")"

# 7. the real course content syncs cleanly (no count assertions: it grows with every unit)
if $SYNC > "$TMP/sync7.out" 2>&1; then echo "ok - real content/ syncs without errors"; else echo "not ok - real content/ failed to sync"; cat "$TMP/sync7.out"; failures=$((failures + 1)); fi
check "real content: every lesson has exercises" 0 "$(q 'select count(*) from lessons l where not exists (select 1 from exercises x where x.lesson_id = l.id)')"

[ "$failures" -eq 0 ] && echo "# all content sync checks passed" || { echo "# $failures content sync check(s) failed"; exit 1; }
