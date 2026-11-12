import { SerialPort } from 'serialport'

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
  writeByte(byte: number): Promise<void>
}

const READER_BAUD_RATE = 115200

/** Connection to the physical reader: 115200 8N1. */
export function createSerialConnection(path: string, events: ConnectionEvents): ReaderConnection {
  const port = new SerialPort({
    path,
    baudRate: READER_BAUD_RATE,
    dataBits: 8,
    stopBits: 1,
    parity: 'none',
    autoOpen: false
  })
  let closedByApp = false

  // Listeners are registered once per connection. The old app registered them
  // again on every open and ended up receiving each ID several times.
  port.on('data', (data: Buffer) => events.onData(data.toString('latin1')))
  port.on('close', (error: (Error & { disconnected?: boolean }) | null) => {
    if (closedByApp) {
      events.onClosed(null)
    } else {
      events.onClosed(error?.disconnected ? 'El lector se desconectó.' : describe(error))
    }
  })
  // Without this listener, a port error would crash the main process.
  port.on('error', () => undefined)

  return {
    path,
    open: () =>
      new Promise((resolve, reject) => {
        port.open((error) => (error ? reject(error) : resolve()))
      }),
    close: () =>
      new Promise((resolve, reject) => {
        if (!port.isOpen) return resolve()
        closedByApp = true
        port.close((error) => (error ? reject(error) : resolve()))
      }),
    writeByte: (byte) =>
      new Promise((resolve, reject) => {
        port.write(Uint8Array.of(byte), (error) => (error ? reject(error) : resolve()))
      })
  }
}

function describe(error: Error | null): string {
  return error ? `El puerto se cerró: ${error.message}` : 'El puerto se cerró inesperadamente.'
}
