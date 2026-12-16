import { describe, expect, test } from 'vitest'
import { addKeys, keysReducer } from './keys-reducer'

const A = 'a70000123456ab01'
const B = '5c0000abcdef1201'
const C = '1100000000000001'

describe('addKeys', () => {
  test('appends new IDs and reports them as added', () => {
    expect(addKeys([A], [B, C])).toEqual({ keys: [A, B, C], added: [B, C], duplicates: [] })
  })

  test('skips IDs that are already in the list', () => {
    expect(addKeys([A, B], [B, C])).toEqual({ keys: [A, B, C], added: [C], duplicates: [B] })
  })

  test('skips IDs repeated inside the same batch', () => {
    expect(addKeys([], [A, A])).toEqual({ keys: [A], added: [A], duplicates: [A] })
  })

  test('does not mutate the original list', () => {
    const original = [A]

    addKeys(original, [B])

    expect(original).toEqual([A])
  })
})

describe('keysReducer', () => {
  test('add appends only the IDs that are not in the list', () => {
    expect(keysReducer([A], { type: 'add', ids: [A, B] })).toEqual([A, B])
  })

  test('remove deletes the given ID', () => {
    expect(keysReducer([A, B, C], { type: 'remove', id: B })).toEqual([A, C])
  })

  test('replaceAll swaps the whole list and drops duplicates', () => {
    expect(keysReducer([A], { type: 'replaceAll', ids: [B, C, B] })).toEqual([B, C])
  })

  test('removeMany deletes every given ID and keeps the order of the rest', () => {
    expect(keysReducer([A, B, C], { type: 'removeMany', ids: [C, A] })).toEqual([B])
  })

  test('removeMany ignores IDs that are not in the list', () => {
    expect(keysReducer([A, B], { type: 'removeMany', ids: [C] })).toEqual([A, B])
  })

  test('clear empties the list', () => {
    expect(keysReducer([A, B], { type: 'clear' })).toEqual([])
  })
})
