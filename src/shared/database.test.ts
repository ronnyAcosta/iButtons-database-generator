import { describe, expect, test } from 'vitest'
import { crc16xmodem } from './crc16'
import { decodeDatabase, encodeDatabase, isDatabaseFileName } from './database'
import { hexToBytes } from './ibutton'

const ID_A = '3132333435363738'
const ID_B = 'a1b2c3d4e5f60701'

describe('encodeDatabase', () => {
  test('writes each ID as 8 bytes in order, followed by a 2-byte CRC', () => {
    const bytes = encodeDatabase([ID_A, ID_B])

    expect(bytes.length).toBe(18)
    expect([...bytes.slice(0, 8)]).toEqual([0x31, 0x32, 0x33, 0x34, 0x35, 0x36, 0x37, 0x38])
    expect([...bytes.slice(8, 16)]).toEqual([0xa1, 0xb2, 0xc3, 0xd4, 0xe5, 0xf6, 0x07, 0x01])
  })

  test('appends the CRC16-XMODEM of the IDs in big-endian', () => {
    const bytes = encodeDatabase([ID_A, ID_B])
    const crc = crc16xmodem(bytes.slice(0, 16))

    expect(bytes[16]).toBe(crc >> 8)
    expect(bytes[17]).toBe(crc & 0xff)
  })

  test('produces only the CRC 0x0000 for an empty list', () => {
    expect([...encodeDatabase([])]).toEqual([0x00, 0x00])
  })

  test('throws when an ID is not 16 hex characters', () => {
    expect(() => encodeDatabase(['1234'])).toThrow()
  })
})

describe('decodeDatabase', () => {
  test('returns the same IDs that were encoded, without the CRC', () => {
    const result = decodeDatabase(encodeDatabase([ID_A, ID_B]))

    expect(result).toEqual({ ok: true, ids: [ID_A, ID_B], source: 'crc', discardedBytes: 0 })
  })

  test('accepts a file that only contains the CRC 0x0000', () => {
    expect(decodeDatabase(new Uint8Array([0, 0]))).toEqual({
      ok: true,
      ids: [],
      source: 'crc',
      discardedBytes: 0
    })
  })

  test('reads every byte as keys when the length is a multiple of 8', () => {
    const keysOnly = encodeDatabase([ID_A, ID_B]).slice(0, 16)

    expect(decodeDatabase(keysOnly)).toEqual({
      ok: true,
      ids: [ID_A, ID_B],
      source: 'no-crc',
      discardedBytes: 0
    })
  })

  test('discards the last 2 bytes when the CRC does not match', () => {
    const bytes = encodeDatabase([ID_A])
    const tampered = new Uint8Array([...bytes.slice(0, 8), bytes[8] ^ 0xff, bytes[9]])

    expect(decodeDatabase(tampered)).toEqual({
      ok: true,
      ids: [ID_A],
      source: 'trimmed',
      discardedBytes: 2
    })
  })

  test.each([1, 3, 5, 7])('discards %i extra bytes at the end', (extra) => {
    const bytes = new Uint8Array([...hexToBytes(ID_A), ...new Uint8Array(extra).fill(0xaa)])

    expect(decodeDatabase(bytes)).toEqual({
      ok: true,
      ids: [ID_A],
      source: 'trimmed',
      discardedBytes: extra
    })
  })

  test.each([0, 1, 7])('rejects a file of %i bytes, with no complete key', (length) => {
    expect(decodeDatabase(new Uint8Array(length).fill(0xaa))).toEqual({
      ok: false,
      error: 'no-keys'
    })
  })

  test('rejects a 2-byte file whose CRC is not 0x0000', () => {
    expect(decodeDatabase(new Uint8Array([0x12, 0x34]))).toEqual({ ok: false, error: 'no-keys' })
  })
})

describe('isDatabaseFileName', () => {
  test.each(['driverid-db-20261216', 'laboratorio', 'base.bin', 'BASE.BIN', 'base.Bin'])(
    'accepts "%s"',
    (name) => {
      expect(isDatabaseFileName(name)).toBe(true)
    }
  )

  test.each(['foto.png', 'setup.exe', 'llaves.xlsx', 'base.bin.txt', 'base.v2'])(
    'rejects "%s"',
    (name) => {
      expect(isDatabaseFileName(name)).toBe(false)
    }
  )
})
