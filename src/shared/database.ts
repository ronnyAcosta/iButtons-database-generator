import { crc16xmodem } from './crc16'
import { bytesToHex, hexToBytes, ibuttonIdSchema, ID_BYTE_LENGTH, splitIds } from './ibutton'

/**
 * File format (contract with the LMU, do not change):
 *
 *   [ID 1: 8 bytes][ID 2: 8 bytes] … [ID N: 8 bytes][CRC16-XMODEM: 2 bytes, big-endian]
 */
const CRC_BYTE_LENGTH = 2

/**
 * Where the keys came from:
 * - 'crc': the file ended in a valid CRC16, which was removed.
 * - 'no-crc': the length was a multiple of 8, so every byte is a key.
 * - 'trimmed': neither; the last `discardedBytes` bytes were dropped.
 */
export type DecodeSource = 'crc' | 'no-crc' | 'trimmed'

export type DecodeResult =
  | { ok: true; ids: string[]; source: DecodeSource; discardedBytes: number }
  | { ok: false; error: 'no-keys' }

/** A key list has no extension (as the app saves it) or ends in ".bin". */
export function isDatabaseFileName(name: string): boolean {
  return !name.includes('.') || /\.bin$/i.test(name)
}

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

function hasValidCrc(bytes: Uint8Array): boolean {
  if (bytes.length % ID_BYTE_LENGTH !== CRC_BYTE_LENGTH) return false
  const payload = bytes.subarray(0, -CRC_BYTE_LENGTH)
  const storedCrc = (bytes[bytes.length - 2] << 8) | bytes[bytes.length - 1]
  return crc16xmodem(payload) === storedCrc
}

/**
 * Reads a key list. A valid CRC is removed (it is recalculated on generate);
 * without one, the file is cut to whole 8-byte keys. Fails only when no
 * complete key is left, except for the empty database (CRC 0x0000 alone).
 */
export function decodeDatabase(bytes: Uint8Array): DecodeResult {
  if (hasValidCrc(bytes)) {
    const payload = bytes.subarray(0, -CRC_BYTE_LENGTH)
    return { ok: true, ids: splitIds(bytesToHex(payload)), source: 'crc', discardedBytes: 0 }
  }

  const discardedBytes = bytes.length % ID_BYTE_LENGTH
  const payload = bytes.subarray(0, bytes.length - discardedBytes)
  if (payload.length === 0) return { ok: false, error: 'no-keys' }

  return {
    ok: true,
    ids: splitIds(bytesToHex(payload)),
    source: discardedBytes === 0 ? 'no-crc' : 'trimmed',
    discardedBytes
  }
}
