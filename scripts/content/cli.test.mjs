import { describe, expect, it } from 'vitest'
import { formatIssues, parseArgs, resolveDatabaseUrl } from './cli.mjs'

describe('parseArgs', () => {
  it('parses the command, flags and key=value options', () => {
    expect(parseArgs(['sync', '--target', 'local', '--dry-run', '--no-prune'])).toEqual({
      command: 'sync',
      target: 'local',
      dryRun: true,
      prune: false,
      strict: false,
      yes: false,
      stdout: false,
      out: null,
      content: null,
    })
  })
  it('accepts a custom content directory', () => {
    expect(parseArgs(['lint', '--content', '/tmp/c'])).toMatchObject({
      command: 'lint',
      content: '/tmp/c',
    })
  })
  it('defaults to pruning and a real run', () => {
    expect(parseArgs(['build'])).toMatchObject({ command: 'build', prune: true, dryRun: false })
  })
  it('rejects unknown flags', () => {
    expect(() => parseArgs(['lint', '--wat'])).toThrow(/unknown option/i)
  })
})

describe('formatIssues', () => {
  it('groups by severity and prints location, code and message', () => {
    const text = formatIssues([
      {
        severity: 'error',
        code: 'ambiguous-blank',
        where: 'u.json › lesson "a"',
        message: 'distractor "x" also fits',
      },
      {
        severity: 'warning',
        code: 'lesson-size',
        where: 'u.json › lesson "a"',
        message: 'has 2 exercises',
      },
    ])
    expect(text).toContain('1 error')
    expect(text).toContain('1 warning')
    expect(text).toContain('ambiguous-blank')
    expect(text).toContain('u.json › lesson "a"')
  })
  it('says so when everything is clean', () => {
    expect(formatIssues([])).toMatch(/no issues/i)
  })
})

describe('resolveDatabaseUrl', () => {
  it('uses the local Supabase default for the local target', () => {
    expect(resolveDatabaseUrl('local', {})).toBe(
      'postgresql://postgres:postgres@127.0.0.1:54322/postgres',
    )
  })
  it('honours PB_LOCAL_DB_URL', () => {
    expect(resolveDatabaseUrl('local', { PB_LOCAL_DB_URL: 'postgresql://x' })).toBe(
      'postgresql://x',
    )
  })
  it('requires SUPABASE_DB_URL for prod', () => {
    expect(() => resolveDatabaseUrl('prod', {})).toThrow(/SUPABASE_DB_URL/)
    expect(resolveDatabaseUrl('prod', { SUPABASE_DB_URL: 'postgresql://prod' })).toBe(
      'postgresql://prod',
    )
  })
  it('rejects unknown targets', () => {
    expect(() => resolveDatabaseUrl('moon', {})).toThrow(/target/i)
  })
})
