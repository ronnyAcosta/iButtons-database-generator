import { crc16xmodem } from './crc16'
import { bytesToHex, hexToBytes, ibuttonIdSchema, ID_BYTE_LENGTH, splitIds } from './ibutton'

/**
 * File format (contract with the LMU, do not change):
 *
 *   [ID 1: 8 bytes][ID 2: 8 bytes] … [ID N: 8 bytes][CRC16-XMODEM: 2 bytes, big-endian]
 */
const CRC_BYTE_LENGTH = 2

export type DecodeResult =
  { ok: true; ids: string[]; crcMatches: boolean } | { ok: false; error: 'invalid-length' }

export function encodeDatabase(ids: readonly string[]): Uint8Array {
  const invalidId = ids.find((id) => !ibuttonIdSchema.safeParse(id).success)
  if (invalidId !== undefined) {
    throw new Error(`ID inválido: "${invalidId}". Se esperaban 16 caracteres hex.`)
  }

  const payload = hexToBytes(ids.join(''))
  const crc = crc16xmodem(payload)

  const file = new Uint8Array(payload.length + CRC_BYTE_LENGTH)
  file.set(payload)
  file[payload.length] = crc >> 8
  file[payload.length + 1] = crc & 0xff
  return file
}

/**
 * Reads a database file. The CRC is discarded (it is recalculated on generate),
 * but a mismatch is reported so the UI can warn without blocking.
 */
export function decodeDatabase(bytes: Uint8Array): DecodeResult {
  if (bytes.length % ID_BYTE_LENGTH !== CRC_BYTE_LENGTH) {
    return { ok: false, error: 'invalid-length' }
  }

  const payload = bytes.slice(0, -CRC_BYTE_LENGTH)
  const storedCrc = (bytes[bytes.length - 2] << 8) | bytes[bytes.length - 1]

  return {
    ok: true,
    ids: splitIds(bytesToHex(payload)),
    crcMatches: crc16xmodem(payload) === storedCrc
  }
}
