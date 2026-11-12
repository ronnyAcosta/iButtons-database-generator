import { z } from 'zod'
import { crc8Dallas } from './crc8'

export const ID_BYTE_LENGTH = 8
export const ID_HEX_LENGTH = ID_BYTE_LENGTH * 2
export const DS1990A_FAMILY_CODE = 0x01

/** Un ID tal como se guarda en el estado: 16 caracteres hex en minúsculas. */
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

/** Corta una cadena hex en IDs de 16 caracteres. */
export function splitIds(hex: string): string[] {
  const ids: string[] = []
  for (let i = 0; i < hex.length; i += ID_HEX_LENGTH) {
    ids.push(hex.slice(i, i + ID_HEX_LENGTH))
  }
  return ids
}

/**
 * Interpreta lo que el usuario escribe a mano: uno o varios IDs concatenados.
 * Los espacios y saltos de línea se ignoran.
 */
export function parseManualInput(input: string): ManualInputResult {
  const hex = input.replace(/\s+/g, '').toLowerCase()

  if (hex.length === 0) return { ok: false, error: 'empty' }
  if (!/^[0-9a-f]+$/.test(hex)) return { ok: false, error: 'invalid-chars' }
  if (hex.length % ID_HEX_LENGTH !== 0) return { ok: false, error: 'incomplete' }

  return { ok: true, ids: splitIds(hex) }
}

/**
 * Indica si el ID parece una llave DS1990A legítima: CRC8 Dallas correcto y
 * family code 01.
 *
 * El lector imprime la ROM al revés (CRC8 primero, family code al final), así
 * que se invierte para volver al orden 1-Wire antes de calcular el CRC8.
 */
export function isVerifiedDs1990a(id: string): boolean {
  if (!ibuttonIdSchema.safeParse(id).success) return false

  const rom = hexToBytes(id).reverse()
  const storedCrc = rom[ID_BYTE_LENGTH - 1]

  return rom[0] === DS1990A_FAMILY_CODE && crc8Dallas(rom.slice(0, -1)) === storedCrc
}
