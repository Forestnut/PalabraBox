// content:lint | content:build | content:sync  — see docs/CONTENT_GUIDE.md
//
//   node scripts/content/cli.mjs lint [--strict] [--content DIR]
//   node scripts/content/cli.mjs build [--out FILE | --stdout] [--no-prune] [--dry-run]
//   node scripts/content/cli.mjs sync --target local|prod [--dry-run] [--no-prune] [--yes]
//
// sync pipes the generated SQL into `psql` (one transaction). Production needs SUPABASE_DB_URL in the
// environment (never stored in the repository) and an explicit --yes.

import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { lintContent } from './lint.mjs'
import { loadContent } from './schema.mjs'
import { buildSyncSql } from './sql.mjs'

const LOCAL_DB_URL = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres'
const DEFAULT_OUT = path.join('content', '.build', 'sync.sql')

export function parseArgs(argv) {
  const [command, ...rest] = argv
  const opts = {
    command,
    target: null,
    dryRun: false,
    prune: true,
    strict: false,
    yes: false,
    stdout: false,
    out: null,
    content: null,
  }
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i]
    if (a === '--dry-run') opts.dryRun = true
    else if (a === '--no-prune') opts.prune = false
    else if (a === '--strict') opts.strict = true
    else if (a === '--yes') opts.yes = true
    else if (a === '--stdout') opts.stdout = true
    else if (a === '--target') opts.target = rest[++i]
    else if (a === '--out') opts.out = rest[++i]
    else if (a === '--content') opts.content = rest[++i]
    else throw new Error(`Unknown option: ${a}`)
  }
  return opts
}

export function formatIssues(issues) {
  if (!issues.length) return 'Content lint: no issues.'
  const errors = issues.filter((i) => i.severity === 'error')
  const warnings = issues.filter((i) => i.severity === 'warning')
  const line = (i) =>
    `  ${i.severity === 'error' ? '✗' : '!'} [${i.code}] ${i.where}\n      ${i.message}`
  const parts = []
  if (errors.length) parts.push(errors.map(line).join('\n'))
  if (warnings.length) parts.push(warnings.map(line).join('\n'))
  parts.push(
    `${errors.length} error${errors.length === 1 ? '' : 's'}, ${warnings.length} warning${warnings.length === 1 ? '' : 's'}`,
  )
  return parts.join('\n\n')
}

export function resolveDatabaseUrl(target, env = process.env) {
  if (target === 'local') return env.PB_LOCAL_DB_URL || LOCAL_DB_URL
  if (target === 'prod') {
    if (!env.SUPABASE_DB_URL)
      throw new Error('Set SUPABASE_DB_URL (the Postgres connection string) to sync to production.')
    return env.SUPABASE_DB_URL
  }
  throw new Error(`Unknown target "${target}" (use local or prod).`)
}

function loadAndLint({ strict, content: dir }) {
  const { content, errors } = loadContent(dir ?? undefined)
  if (errors.length) {
    console.error(`Content files are invalid:\n${errors.map((e) => `  ✗ ${e}`).join('\n')}`)
    process.exit(1)
  }
  const issues = lintContent(content)
  console.log(formatIssues(issues))
  const failed = issues.some((i) => i.severity === 'error' || (strict && i.severity === 'warning'))
  return { content, failed }
}

function main() {
  const opts = parseArgs(process.argv.slice(2))
  if (!['lint', 'build', 'sync'].includes(opts.command)) {
    console.error('Usage: content <lint|build|sync> [options] — see docs/CONTENT_GUIDE.md')
    process.exit(2)
  }
  const { content, failed } = loadAndLint(opts)
  if (failed) process.exit(1)
  if (opts.command === 'lint') return

  const sql = buildSyncSql(content, { prune: opts.prune, dryRun: opts.dryRun })
  if (opts.command === 'build') {
    if (opts.stdout) return void process.stdout.write(sql)
    const out = opts.out ?? DEFAULT_OUT
    fs.mkdirSync(path.dirname(out), { recursive: true })
    fs.writeFileSync(out, sql)
    console.log(`Wrote ${out}`)
    return
  }

  // sync
  if (!opts.target) throw new Error('sync needs --target local|prod')
  if (opts.target === 'prod' && !opts.dryRun && !opts.yes) {
    throw new Error('Refusing to write to production without --yes (use --dry-run to preview).')
  }
  const url = resolveDatabaseUrl(opts.target)
  console.log(
    `${opts.dryRun ? 'Dry run' : 'Syncing'} -> ${opts.target}${opts.prune ? '' : ' (no prune)'}`,
  )
  const result = spawnSync('psql', [url, '-v', 'ON_ERROR_STOP=1', '-q', '-X', '-f', '-'], {
    input: sql,
    stdio: ['pipe', 'inherit', 'inherit'],
  })
  if (result.error) throw result.error
  process.exit(result.status ?? 1)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main()
  } catch (err) {
    console.error(err instanceof Error ? err.message : err)
    process.exit(1)
  }
}
