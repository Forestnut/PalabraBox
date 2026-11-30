#!/usr/bin/env bash
# Rebuilds a throwaway Postgres database from supabase/migrations and runs the pgTAP
# tests in supabase/tests/database. Needs a local Postgres with the pgTAP extension
# (CI and `supabase test db` do the same job against the Supabase stack).
#
#   PGHOST=/tmp PGPORT=54399 PGUSER=postgres scripts/db/test-local.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
# shellcheck source=scripts/db/lib.sh
source scripts/db/lib.sh
pb_rebuild_db pb_test
fail=0
for t in supabase/tests/database/*.test.sql; do
  echo "# $t"
  out=$($PSQL -d pb_test -At -f "$t" 2>&1) || true
  echo "$out"
  if echo "$out" | grep -qE '^(not ok|# Looks like|psql:.*ERROR)'; then fail=1; fi
done
exit $fail
