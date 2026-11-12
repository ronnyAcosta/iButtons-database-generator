/** The reader ends every ID with this character (no line break). */
export const READER_DELIMITER = '*'

/** Byte sent back to the reader: turns on the green or the red LED. */
export const ACK_NEW_KEY = 0x00
export const ACK_DUPLICATE_KEY = 0x01

const TRAILING_ID = /[0-9a-f]{16}$/i
const MAX_PENDING_LENGTH = 256

export interface ReaderBufferSplit {
  ids: string[]
  /** Text left after the last delimiter; it is prepended to the next chunk. */
  rest: string
}

export interface LastRead {
  id: string
  at: number
}

/**
 * Extracts the ID from a fragment received between two delimiters.
 *
 * The firmware sends its errors ("CRC invalid", "not DS1990A") with a line
 * break but no delimiter, so they end up glued in front of the next ID.
 * That is why only the last 16 hex characters are taken.
 */
export function extractIdFromFragment(fragment: string): string | null {
  const match = TRAILING_ID.exec(fragment.replace(/\s+/g, ''))
  return match ? match[0].toLowerCase() : null
}

/** Splits the data buffered from the serial port into complete IDs and the pending rest. */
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
 * While the key stays on the reader, it is resent every ~0.5–1.5 s.
 * Those consecutive reads of the same ID are ignored.
 */
export function isRepeatedRead(
  last: LastRead | null,
  id: string,
  now: number,
  windowMs: number
): boolean {
  return last !== null && last.id === id && now - last.at <= windowMs
}
