import { SerialPort } from 'serialport'

/** Lo que una conexión le avisa a quien la usa. */
export interface ConnectionEvents {
  onData(chunk: string): void
  /** `error` es null cuando el cierre lo pidió la app. */
  onClosed(error: string | null): void
}

/** Interfaz común del lector real y del simulador. */
export interface ReaderConnection {
  readonly path: string
  open(): Promise<void>
  close(): Promise<void>
  writeByte(byte: number): Promise<void>
}

const READER_BAUD_RATE = 115200

/** Conexión con el lector físico: 115200 8N1. */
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

  // Los listeners se registran una sola vez por conexión. La app vieja los
  // volvía a registrar en cada apertura y terminaba recibiendo cada ID repetido.
  port.on('data', (data: Buffer) => events.onData(data.toString('latin1')))
  port.on('close', (error: (Error & { disconnected?: boolean }) | null) => {
    if (closedByApp) {
      events.onClosed(null)
    } else {
      events.onClosed(error?.disconnected ? 'El lector se desconectó.' : describe(error))
    }
  })
  // Sin este listener, un error del puerto tumbaría el proceso main.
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
