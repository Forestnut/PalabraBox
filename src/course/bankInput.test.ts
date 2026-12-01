import { describe, expect, it } from 'vitest'
import { insertAt, resolveTyped } from './bankInput'

const tiles = [
  { id: 't0', text: 'Thank' },
  { id: 't1', text: 'you' },
  { id: 't2', text: 'thanks' },
  { id: 't3', text: 'very' },
  { id: 't4', text: 'much' },
]

describe('insertAt', () => {
  it('inserts a tile at an index', () => {
    expect(insertAt(['a', 'c'], 'b', 1)).toEqual(['a', 'b', 'c'])
  })
  it('appends when the index is past the end or missing', () => {
    expect(insertAt(['a'], 'b', 9)).toEqual(['a', 'b'])
    expect(insertAt(['a'], 'b')).toEqual(['a', 'b'])
  })
  it('never duplicates a tile that is already placed', () => {
    expect(insertAt(['a', 'b'], 'a', 1)).toEqual(['a', 'b'])
  })
})

describe('resolveTyped', () => {
  it('commits a unique exact match immediately, ignoring case', () => {
    expect(resolveTyped('you', tiles, [], false)).toBe('t1')
    expect(resolveTyped('YOU', tiles, [], false)).toBe('t1')
  })
  it('waits while a longer tile still starts with the typed letters', () => {
    // "thank" is a full word but "thanks" is also possible, so wait for space.
    expect(resolveTyped('thank', tiles, [], false)).toBeNull()
  })
  it('on commit (space) takes the exact match before a longer prefix match', () => {
    expect(resolveTyped('thank', tiles, [], true)).toBe('t0')
  })
  it('on commit takes the first tile starting with the letters', () => {
    expect(resolveTyped('ve', tiles, [], true)).toBe('t3')
  })
  it('skips tiles that are already placed', () => {
    expect(resolveTyped('thank', tiles, ['t0'], true)).toBe('t2')
  })
  it('returns null for nothing typed or no match', () => {
    expect(resolveTyped('', tiles, [], true)).toBeNull()
    expect(resolveTyped('xyz', tiles, [], true)).toBeNull()
  })
  it('ignores punctuation typed around a word', () => {
    expect(resolveTyped('much.', tiles, [], true)).toBe('t4')
  })
})
