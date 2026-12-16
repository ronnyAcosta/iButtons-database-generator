import { describe, expect, test } from 'vitest'
import { headerCheckState, keepExisting, toggleIds } from './selection'

const A = 'a70000123456ab01'
const B = '5c0000abcdef1201'
const C = '1100000000000001'

describe('headerCheckState', () => {
  test('is false when no visible row is selected', () => {
    expect(headerCheckState([A, B], new Set([C]))).toBe(false)
  })

  test('is true when every visible row is selected', () => {
    expect(headerCheckState([A, B], new Set([A, B, C]))).toBe(true)
  })

  test('is indeterminate when only some visible rows are selected', () => {
    expect(headerCheckState([A, B], new Set([A]))).toBe('indeterminate')
  })

  test('is false when there are no visible rows', () => {
    expect(headerCheckState([], new Set([A]))).toBe(false)
  })
})

describe('toggleIds', () => {
  test('adds the IDs when checked', () => {
    expect(toggleIds(new Set([A]), [B, C], true)).toEqual(new Set([A, B, C]))
  })

  test('removes the IDs when unchecked', () => {
    expect(toggleIds(new Set([A, B, C]), [A, B], false)).toEqual(new Set([C]))
  })

  test('does not mutate the original set', () => {
    const original = new Set([A])

    toggleIds(original, [B], true)

    expect(original).toEqual(new Set([A]))
  })
})

describe('keepExisting', () => {
  test('drops the IDs that are no longer in the list', () => {
    expect(keepExisting(new Set([A, B]), [B, C])).toEqual(new Set([B]))
  })

  test('returns the same set when nothing changes, to avoid a re-render', () => {
    const selected = new Set([A])

    expect(keepExisting(selected, [A, B])).toBe(selected)
  })
})
