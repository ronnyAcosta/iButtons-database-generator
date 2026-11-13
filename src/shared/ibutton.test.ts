import { describe, expect, test } from 'vitest'
import { crc8Dallas } from './crc8'
import {
  bytesToHex,
  hexToBytes,
  isVerifiedDs1990a,
  parseManualInput,
  splitManualDraft
} from './ibutton'

/** Builds an ID with a valid CRC8 in the order the reader prints it. */
function buildReaderId(familyCode: number, serial: number[]): string {
  const romWithoutCrc = new Uint8Array([familyCode, ...serial])
  const rom = [...romWithoutCrc, crc8Dallas(romWithoutCrc)]
  return bytesToHex(new Uint8Array(rom.reverse()))
}

const VALID_ID = buildReaderId(0x01, [0x11, 0x22, 0x33, 0x44, 0x55, 0x66])
const OTHER_VALID_ID = buildReaderId(0x01, [0xaa, 0xbb, 0xcc, 0xdd, 0xee, 0xff])

describe('hex conversion', () => {
  test('converts a hex string to bytes in the same order', () => {
    expect(hexToBytes('00ff10a5')).toEqual(new Uint8Array([0x00, 0xff, 0x10, 0xa5]))
  })

  test('converts bytes to lowercase zero-padded hex', () => {
    expect(bytesToHex(new Uint8Array([0x00, 0xff, 0x0a]))).toBe('00ff0a')
  })
})

describe('parseManualInput', () => {
  test('returns one lowercase ID for 16 hex characters', () => {
    expect(parseManualInput('AB000012345678 01'.replace(' ', ''))).toEqual({
      ok: true,
      ids: ['ab00001234567801']
    })
  })

  test('splits several concatenated IDs', () => {
    expect(parseManualInput(VALID_ID + OTHER_VALID_ID)).toEqual({
      ok: true,
      ids: [VALID_ID, OTHER_VALID_ID]
    })
  })

  test('ignores spaces and line breaks between IDs', () => {
    expect(parseManualInput(` ${VALID_ID}\r\n${OTHER_VALID_ID} `)).toEqual({
      ok: true,
      ids: [VALID_ID, OTHER_VALID_ID]
    })
  })

  test('rejects empty input', () => {
    expect(parseManualInput('   ')).toEqual({ ok: false, error: 'empty' })
  })

  test('rejects non-hex characters', () => {
    expect(parseManualInput('zz00001234567801')).toEqual({ ok: false, error: 'invalid-chars' })
  })

  test('rejects a length that is not a multiple of 16', () => {
    expect(parseManualInput(VALID_ID + 'abc')).toEqual({ ok: false, error: 'incomplete' })
  })
})

describe('isVerifiedDs1990a', () => {
  test('accepts an ID with valid CRC8 and family code 01', () => {
    expect(isVerifiedDs1990a(VALID_ID)).toBe(true)
  })

  test('rejects an ID whose CRC8 does not match', () => {
    const corrupted = (VALID_ID.startsWith('00') ? 'ff' : '00') + VALID_ID.slice(2)

    expect(isVerifiedDs1990a(corrupted)).toBe(false)
  })

  test('rejects an ID with a family code other than 01', () => {
    expect(isVerifiedDs1990a(buildReaderId(0x02, [0x1c, 0xb8, 0x01, 0x00, 0x00, 0x00]))).toBe(false)
  })

  test('rejects strings that are not 16 hex characters', () => {
    expect(isVerifiedDs1990a('1234')).toBe(false)
  })
})

describe('splitManualDraft', () => {
  test('returns nothing for an empty draft', () => {
    expect(splitManualDraft('')).toEqual({ complete: [], partial: '' })
  })

  test('keeps a short draft as the partial ID', () => {
    expect(splitManualDraft('A7000')).toEqual({ complete: [], partial: 'A7000' })
  })

  test('returns exactly one complete ID for 16 characters', () => {
    expect(splitManualDraft(VALID_ID)).toEqual({ complete: [VALID_ID], partial: '' })
  })

  test('separates complete IDs from the incomplete tail', () => {
    expect(splitManualDraft(`${VALID_ID}${OTHER_VALID_ID}5F001`)).toEqual({
      complete: [VALID_ID, OTHER_VALID_ID],
      partial: '5F001'
    })
  })
})
