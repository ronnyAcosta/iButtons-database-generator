import { z } from 'zod'
import { crc8Dallas } from './crc8'

export const ID_BYTE_LENGTH = 8
export const ID_HEX_LENGTH = ID_BYTE_LENGTH * 2
export const DS1990A_FAMILY_CODE = 0x01

/** An ID as stored in state: 16 lowercase hex characters. */
export const ibuttonIdSchema = z.string().regex(/^[0-9a-f]{16}$/)

export type ManualInputError = 'empty' | 'invalid-chars' | 'incomplete'

export type ManualInputResult = { ok: true; ids: string[] } | { ok: false; error: ManualInputError }

export function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2)
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16)
  }
  return bytes
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** Splits a hex string into 16-character IDs. */
export function splitIds(hex: string): string[] {
  const ids: string[] = []
  for (let i = 0; i < hex.length; i += ID_HEX_LENGTH) {
    ids.push(hex.slice(i, i + ID_HEX_LENGTH))
  }
  return ids
}

export interface ManualDraft {
  /** IDs that already have their 16 characters. */
  complete: string[]
  /** Characters of the last, still incomplete ID ('' if none). */
  partial: string
}

/** Splits what is being typed into complete IDs and the incomplete tail. */
export function splitManualDraft(hex: string): ManualDraft {
  const completeLength = hex.length - (hex.length % ID_HEX_LENGTH)
  return {
    complete: splitIds(hex.slice(0, completeLength)),
    partial: hex.slice(completeLength)
  }
}

/**
 * Parses what the user types by hand: one or several concatenated IDs.
 * Spaces and line breaks are ignored.
 */
export function parseManualInput(input: string): ManualInputResult {
  const hex = input.replace(/\s+/g, '').toLowerCase()

  if (hex.length === 0) return { ok: false, error: 'empty' }
  if (!/^[0-9a-f]+$/.test(hex)) return { ok: false, error: 'invalid-chars' }
  if (hex.length % ID_HEX_LENGTH !== 0) return { ok: false, error: 'incomplete' }

  return { ok: true, ids: splitIds(hex) }
}

/**
 * Tells whether the ID looks like a genuine DS1990A key: correct Dallas CRC8
 * and family code 01.
 *
 * The reader prints the ROM reversed (CRC8 first, family code last), so it is
 * reversed back to 1-Wire order before calculating the CRC8.
 */
export function isVerifiedDs1990a(id: string): boolean {
  if (!ibuttonIdSchema.safeParse(id).success) return false

  const rom = hexToBytes(id).reverse()
  const storedCrc = rom[ID_BYTE_LENGTH - 1]

  return rom[0] === DS1990A_FAMILY_CODE && crc8Dallas(rom.slice(0, -1)) === storedCrc
}
