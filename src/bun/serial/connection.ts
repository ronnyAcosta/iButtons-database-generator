import { openSerialPort, type SerialHandle } from '../win32/serial-port'

/** What a connection reports to whoever uses it. */
export interface ConnectionEvents {
  onData(chunk: string): void
  /** `error` is null when the app itself requested the close. */
  onClosed(error: string | null): void
}

/** Interface shared by the real reader and the simulator. */
export interface ReaderConnection {
  readonly path: string
  open(): Promise<void>
  close(): Promise<void>
  /** Closes the connection reporting `reason` as the error (for example, the device vanished). */
  abort(reason: string): void
  writeByte(byte: number): Promise<void>
}

const READER_BAUD_RATE = 115200
/** How often received bytes are collected. The reader sends ~17 bytes per key. */
const READ_POLL_INTERVAL_MS = 20
export const DISCONNECTED_MESSAGE = 'El lector se desconectó.'

const latin1 = new TextDecoder('latin1')

/** Connection to the physical reader: 115200 8N1. */
export function createSerialConnection(path: string, events: ConnectionEvents): ReaderConnection {
  let port: SerialHandle | null = null
  let poller: ReturnType<typeof setInterval> | null = null

  function shutDown(error: string | null): void {
    if (!port) return
    if (poller) clearInterval(poller)
    poller = null
    port.close()
    port = null
    events.onClosed(error)
  }

  function poll(): void {
    if (!port) return
    const bytes = port.read()
    // A failed read means the USB device was unplugged.
    if (bytes === null) return shutDown(DISCONNECTED_MESSAGE)
    if (bytes.length > 0) events.onData(latin1.decode(bytes))
  }

  return {
    path,
    open: async () => {
      if (port) return
      port = openSerialPort(path, READER_BAUD_RATE)
      poller = setInterval(poll, READ_POLL_INTERVAL_MS)
    },
    close: async () => shutDown(null),
    abort: (reason) => shutDown(reason),
    writeByte: async (byte) => {
      if (!port) throw new Error('No hay ningún puerto abierto.')
      port.write(Uint8Array.of(byte))
    }
  }
}
