import { describe, expect, it } from 'vitest'
import { afterGrade, returnsIn, tally } from './session'

describe('afterGrade', () => {
  it('sends a missed card to the back and moves on to the next one', () => {
    expect(afterGrade(['a', 'b', 'c'], 'again')).toEqual(['b', 'c', 'a'])
  })
  it('drops a known card', () => {
    expect(afterGrade(['a', 'b'], 'good')).toEqual(['b'])
    expect(afterGrade(['a', 'b'], 'easy')).toEqual(['b'])
  })
  it('keeps a lone missed card in the queue', () => {
    expect(afterGrade(['a'], 'again')).toEqual(['a'])
    expect(afterGrade(['a'], 'good')).toEqual([])
  })
  it('handles an empty queue', () => {
    expect(afterGrade([], 'good')).toEqual([])
  })
})

describe('tally', () => {
  it('counts misses and known cards apart', () => {
    let t = { again: 0, know: 0 }
    t = tally(t, 'again')
    t = tally(t, 'good')
    t = tally(t, 'easy')
    expect(t).toEqual({ again: 1, know: 2 })
  })
})

describe('returnsIn', () => {
  it('names today, tomorrow and later', () => {
    expect(returnsIn(0)).toEqual({ kind: 'today' })
    expect(returnsIn(1)).toEqual({ kind: 'tomorrow' })
    expect(returnsIn(7)).toEqual({ kind: 'days', n: 7 })
  })
})
