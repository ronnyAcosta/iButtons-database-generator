import { describe, expect, test } from 'vitest'
import { extractIdFromFragment, isRepeatedRead, splitReaderBuffer } from './reader-parser'

const ID = 'a70000123456ab01'
const OTHER_ID = '5c0000abcdef1201'

describe('extractIdFromFragment', () => {
  test('returns a clean 16-hex fragment as is', () => {
    expect(extractIdFromFragment(ID)).toBe(ID)
  })

  test('lowercases the ID', () => {
    expect(extractIdFromFragment(ID.toUpperCase())).toBe(ID)
  })

  test('recovers the ID when a firmware error line was glued before it', () => {
    expect(extractIdFromFragment(`CRC invalid\r\n${ID}`)).toBe(ID)
    expect(extractIdFromFragment(`not DS1990A\r\nnot DS1990A\r\n${ID}`)).toBe(ID)
  })

  test('returns null when the fragment does not end in an ID', () => {
    expect(extractIdFromFragment('CRC invalid\r\n')).toBeNull()
    expect(extractIdFromFragment('a7000012')).toBeNull()
    expect(extractIdFromFragment('')).toBeNull()
  })
})

describe('splitReaderBuffer', () => {
  test('returns every complete ID and keeps the unfinished tail', () => {
    expect(splitReaderBuffer(`${ID}*${OTHER_ID}*a700`)).toEqual({
      ids: [ID, OTHER_ID],
      rest: 'a700'
    })
  })

  test('returns no IDs while the delimiter has not arrived', () => {
    expect(splitReaderBuffer(ID)).toEqual({ ids: [], rest: ID })
  })

  test('skips fragments without a valid ID', () => {
    expect(splitReaderBuffer(`garbage*${ID}*`)).toEqual({ ids: [ID], rest: '' })
  })

  test('caps the pending tail so noise cannot grow without limit', () => {
    const noise = 'x'.repeat(5000)

    expect(splitReaderBuffer(noise).rest.length).toBeLessThanOrEqual(256)
  })
})

describe('isRepeatedRead', () => {
  const windowMs = 3000

  test('is false when nothing was read before', () => {
    expect(isRepeatedRead(null, ID, 1000, windowMs)).toBe(false)
  })

  test('is true for the same ID inside the window', () => {
    expect(isRepeatedRead({ id: ID, at: 1000 }, ID, 3500, windowMs)).toBe(true)
  })

  test('is false for the same ID once the window has passed', () => {
    expect(isRepeatedRead({ id: ID, at: 1000 }, ID, 4001, windowMs)).toBe(false)
  })

  test('is false for a different ID', () => {
    expect(isRepeatedRead({ id: ID, at: 1000 }, OTHER_ID, 1200, windowMs)).toBe(false)
  })
})
