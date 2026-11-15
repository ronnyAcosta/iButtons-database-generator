import { describe, expect, it } from 'vitest'
import { base64ToBytes, bytesToBase64 } from './base64'

describe('base64', () => {
  it('encodes bytes the same way as the standard alphabet', () => {
    expect(bytesToBase64(Uint8Array.of(0x00, 0x31, 0xc3, 0xff))).toBe('ADHD/w==')
  })

  it('round-trips every byte value', () => {
    const bytes = Uint8Array.from({ length: 256 }, (_, index) => index)
    expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes)
  })

  it('handles inputs larger than one encoding chunk', () => {
    const bytes = Uint8Array.from({ length: 100_003 }, (_, index) => (index * 31) % 256)
    expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes)
  })

  it('handles an empty input', () => {
    expect(bytesToBase64(new Uint8Array())).toBe('')
    expect(base64ToBytes('')).toEqual(new Uint8Array())
  })

  it('rejects text that is not base64', () => {
    expect(() => base64ToBytes('no es base64!')).toThrow()
  })
})
