# shellcheck shell=bash
# Shared helpers for the local database test scripts (source this file from the repo root).
PSQL="psql -v ON_ERROR_STOP=1 -q"

# pb_rebuild_db NAME — drops/creates NAME and applies every migration in order.
pb_rebuild_db() {
  local db="$1"
  $PSQL -d postgres -c "drop database if exists $db" -c "create database $db" >/dev/null
  $PSQL -d "$db" -c "do \$\$ begin
    if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
    if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
    if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin; end if;
  end \$\$" -c "create extension if not exists pgtap" >/dev/null
  # Minimal stand-in for Supabase Auth (the real schema exists on the platform): users + auth.uid().
  $PSQL -d "$db" -c "create schema if not exists auth;
    create table if not exists auth.users (id uuid primary key default gen_random_uuid(), email text, is_anonymous boolean not null default false, created_at timestamptz not null default now(), last_sign_in_at timestamptz);
    create table if not exists auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users (id) on delete cascade, provider text not null);
    create or replace function auth.uid() returns uuid language sql stable as \$f\$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid \$f\$;
    grant usage on schema auth to anon, authenticated, service_role;
    grant execute on function auth.uid() to anon, authenticated, service_role" >/dev/null
  local f
  for f in supabase/migrations/*.sql; do
    $PSQL -d "$db" -f "$f" >/dev/null 2>&1 || { echo "migration failed: $f"; $PSQL -d "$db" -f "$f"; return 1; }
  done
}
