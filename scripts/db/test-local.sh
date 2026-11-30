#!/usr/bin/env bash
# Rebuilds a throwaway Postgres database from supabase/migrations and runs the pgTAP
# tests in supabase/tests/database. Needs a local Postgres with the pgTAP extension
# (CI and `supabase test db` do the same job against the Supabase stack).
#
#   PGHOST=/tmp PGPORT=54399 PGUSER=postgres scripts/db/test-local.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=pb_test
PSQL="psql -v ON_ERROR_STOP=1 -q"
$PSQL -d postgres -c "drop database if exists $DB" -c "create database $DB" >/dev/null
$PSQL -d $DB -c "do \$\$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin; end if;
end \$\$" -c "create extension if not exists pgtap" >/dev/null
for f in supabase/migrations/*.sql; do $PSQL -d $DB -f "$f" >/dev/null 2>&1 || { echo "migration failed: $f"; $PSQL -d $DB -f "$f"; exit 1; }; done
fail=0
for t in supabase/tests/database/*.test.sql; do
  echo "# $t"
  out=$($PSQL -d $DB -At -f "$t" 2>&1) || true
  echo "$out"
  if echo "$out" | grep -qE '^(not ok|# Looks like you failed|psql:.*ERROR)'; then fail=1; fi
done
exit $fail
