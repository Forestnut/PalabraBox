import { describe, expect, it } from 'vitest'
import { linePool, pickLine, type SpeechContext } from './lines'

const base: SpeechContext = { hour: 14, streak: 0, name: null, account: false }

describe('linePool', () => {
  it('adds lines for the situation', () => {
    const keys = (c: SpeechContext) => linePool(c).map((l) => l.key)
    expect(keys(base)).not.toContain('boxikStreak')
    expect(keys({ ...base, streak: 3 })).toContain('boxikStreak')
    expect(keys({ ...base, hour: 8 })).toContain('boxikLineMorning')
    expect(keys({ ...base, hour: 21 })).toContain('boxikLineEvening')
    expect(keys({ ...base, account: true })).toContain('boxikLineQuests')
    expect(keys({ ...base, name: 'Ola' })).toContain('profileHello')
  })
})

describe('pickLine', () => {
  it('never repeats the previous line when there is a choice', () => {
    const pool = [{ key: 'boxikHello' as const }, { key: 'boxikLineSmall' as const }]
    for (const r of [0, 0.4, 0.5, 0.99]) {
      expect(pickLine(pool, pool[0], () => r).key).toBe('boxikLineSmall')
    }
    expect(pickLine([pool[0]], pool[0], () => 0).key).toBe('boxikHello')
  })
})
