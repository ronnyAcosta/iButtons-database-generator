import { crc8Dallas } from '@shared/crc8'
import { bytesToHex, DS1990A_FAMILY_CODE } from '@shared/ibutton'
import { READER_DELIMITER } from '@shared/reader-parser'
import type { ConnectionEvents, ReaderConnection } from './connection'

/**
 * Fake reader for developing without the hardware. It mimics the firmware: it
 * sends each ID as 16 lowercase hex characters followed by '*', repeats it while
 * the key "stays on the reader", and sometimes prepends an undelimited error line.
 */
export const SIMULATOR_PATH = 'SIMULADOR'

const RESEND_INTERVAL_MS = 1000
const PAUSE_BETWEEN_KEYS_MS = 2500
const RESENDS_PER_KEY = 3
const KNOWN_KEY_PROBABILITY = 0.3
const FIRMWARE_ERROR_PROBABILITY = 0.2
const SERIAL_BYTE_LENGTH = 6

function randomReaderId(): string {
  const serial = Array.from({ length: SERIAL_BYTE_LENGTH }, () => Math.floor(Math.random() * 256))
  const romWithoutCrc = Uint8Array.of(DS1990A_FAMILY_CODE, ...serial)
  const rom = Uint8Array.of(...romWithoutCrc, crc8Dallas(romWithoutCrc))
  // The reader prints the ROM from addr[7] to addr[0].
  return bytesToHex(rom.reverse())
}

export function createSimulatorConnection(events: ConnectionEvents): ReaderConnection {
  const sentIds: string[] = []
  let timer: ReturnType<typeof setTimeout> | null = null

  function pickNextId(): string {
    if (sentIds.length > 0 && Math.random() < KNOWN_KEY_PROBABILITY) {
      return sentIds[Math.floor(Math.random() * sentIds.length)]
    }
    const id = randomReaderId()
    sentIds.push(id)
    return id
  }

  function presentKey(id: string, remainingSends: number): void {
    const errorLine = Math.random() < FIRMWARE_ERROR_PROBABILITY ? 'CRC invalid\r\n' : ''
    events.onData(`${errorLine}${id}${READER_DELIMITER}`)

    timer =
      remainingSends > 1
        ? setTimeout(() => presentKey(id, remainingSends - 1), RESEND_INTERVAL_MS)
        : setTimeout(() => presentKey(pickNextId(), RESENDS_PER_KEY), PAUSE_BETWEEN_KEYS_MS)
  }

  function stop(error: string | null): void {
    if (timer) clearTimeout(timer)
    timer = null
    events.onClosed(error)
  }

  return {
    path: SIMULATOR_PATH,
    open: async () => {
      timer = setTimeout(() => presentKey(pickNextId(), RESENDS_PER_KEY), RESEND_INTERVAL_MS)
    },
    close: async () => stop(null),
    abort: (reason) => stop(reason),
    // The real reader turns on an LED; there is nothing to do here.
    writeByte: async () => undefined
  }
}
