import { describe, expect, test } from 'vitest'
import { crc16xmodem } from './crc16'
import { crc8Dallas } from './crc8'

const ascii = (text: string): Uint8Array => new TextEncoder().encode(text)

describe('crc16xmodem', () => {
  test('returns the standard check value 0x31C3 for "123456789"', () => {
    expect(crc16xmodem(ascii('123456789'))).toBe(0x31c3)
  })

  test('returns 0 for empty input', () => {
    expect(crc16xmodem(new Uint8Array())).toBe(0)
  })

  test('returns 0 when the big-endian CRC is appended to the message', () => {
    const message = ascii('driver id')
    const crc = crc16xmodem(message)

    const withCrc = new Uint8Array([...message, crc >> 8, crc & 0xff])

    expect(crc16xmodem(withCrc)).toBe(0)
  })
})

describe('crc8Dallas', () => {
  test('returns the CRC-8/MAXIM check value 0xA1 for "123456789"', () => {
    expect(crc8Dallas(ascii('123456789'))).toBe(0xa1)
  })

  test('matches the ROM example from the Maxim application note', () => {
    const romWithoutCrc = new Uint8Array([0x02, 0x1c, 0xb8, 0x01, 0x00, 0x00, 0x00])

    expect(crc8Dallas(romWithoutCrc)).toBe(0xa2)
  })
})
