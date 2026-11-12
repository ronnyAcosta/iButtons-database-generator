/** El lector termina cada ID con este carácter (sin salto de línea). */
export const READER_DELIMITER = '*'

/** Byte que se le responde al lector: enciende el LED verde o el rojo. */
export const ACK_NEW_KEY = 0x00
export const ACK_DUPLICATE_KEY = 0x01

const TRAILING_ID = /[0-9a-f]{16}$/i
const MAX_PENDING_LENGTH = 256

export interface ReaderBufferSplit {
  ids: string[]
  /** Texto que quedó después del último delimitador; se antepone al siguiente trozo. */
  rest: string
}

export interface LastRead {
  id: string
  at: number
}

/**
 * Saca el ID de un fragmento recibido entre dos delimitadores.
 *
 * El firmware manda sus errores ("CRC invalid", "not DS1990A") con salto de
 * línea pero sin delimitador, así que quedan pegados delante del siguiente ID.
 * Por eso se toman solo los últimos 16 caracteres hex.
 */
export function extractIdFromFragment(fragment: string): string | null {
  const match = TRAILING_ID.exec(fragment.replace(/\s+/g, ''))
  return match ? match[0].toLowerCase() : null
}

/** Separa lo acumulado del puerto serial en IDs completos y el resto pendiente. */
export function splitReaderBuffer(buffer: string): ReaderBufferSplit {
  const fragments = buffer.split(READER_DELIMITER)
  const rest = fragments[fragments.length - 1].slice(-MAX_PENDING_LENGTH)

  const ids = fragments
    .slice(0, -1)
    .map(extractIdFromFragment)
    .filter((id): id is string => id !== null)

  return { ids, rest }
}

/**
 * Mientras la llave sigue apoyada, el lector la reenvía cada ~0,5–1,5 s.
 * Esas lecturas seguidas del mismo ID se ignoran.
 */
export function isRepeatedRead(
  last: LastRead | null,
  id: string,
  now: number,
  windowMs: number
): boolean {
  return last !== null && last.id === id && now - last.at <= windowMs
}
