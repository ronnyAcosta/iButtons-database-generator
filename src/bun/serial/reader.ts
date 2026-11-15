import { CLOSED_PORT_STATUS, type PortStatus, type ReaderPort } from '@shared/ipc'
import { ACK_DUPLICATE_KEY, ACK_NEW_KEY, splitReaderBuffer } from '@shared/reader-parser'
import { listSerialPorts } from '../win32/port-list'
import { createSerialConnection, DISCONNECTED_MESSAGE, type ReaderConnection } from './connection'
import { createSimulatorConnection, SIMULATOR_PATH } from './simulator'

/** VID of the CH340 USB-serial chip used by the reader. */
const CH340_VENDOR_ID = '1a86'
const PORT_POLL_INTERVAL_MS = 2000
/**
 * Polls in a row the open port must be missing from the list before it counts
 * as unplugged, so one failed enumeration does not end a healthy session.
 */
const MISSES_BEFORE_DISCONNECT = 2

export interface ReaderServiceEvents {
  onPortsChanged(ports: ReaderPort[]): void
  onStatus(status: PortStatus): void
  onKeyRead(id: string): void
}

export interface ReaderService {
  listPorts(): Promise<ReaderPort[]>
  open(path: string): Promise<PortStatus>
  close(): Promise<PortStatus>
  sendAck(isNewKey: boolean): Promise<void>
  startWatchingPorts(): void
  /** Stops watching and closes the port. Called when the app quits. */
  dispose(): Promise<void>
}

interface ReaderServiceOptions {
  includeSimulator: boolean
}

/**
 * Sole owner of the serial port. Only one connection exists at a time, and it
 * lives here, in the Bun process: the webview never touches the hardware.
 */
export function createReaderService(
  events: ReaderServiceEvents,
  options: ReaderServiceOptions
): ReaderService {
  let connection: ReaderConnection | null = null
  let pending = ''
  let watcher: ReturnType<typeof setInterval> | null = null
  let lastPortsSnapshot = ''
  let openPortMisses = 0
  /** Serializes `open` so two overlapping calls cannot both create a connection. */
  let openQueue: Promise<unknown> = Promise.resolve()

  async function listPorts(): Promise<ReaderPort[]> {
    const readers: ReaderPort[] = listSerialPorts()
      .filter((port) => port.vendorId === CH340_VENDOR_ID)
      .map((port) => ({ path: port.path, label: `Lector (${port.path})`, isSimulator: false }))

    return options.includeSimulator
      ? [...readers, { path: SIMULATOR_PATH, label: 'Simulador', isSimulator: true }]
      : readers
  }

  function handleData(chunk: string): void {
    const { ids, rest } = splitReaderBuffer(pending + chunk)
    pending = rest
    ids.forEach((id) => events.onKeyRead(id))
  }

  function handleClosed(source: ReaderConnection, error: string | null): void {
    // A late close from a previous connection must not clobber the current one.
    if (connection !== source) return
    connection = null
    pending = ''
    events.onStatus({ ...CLOSED_PORT_STATUS, error })
  }

  function createConnection(path: string): ReaderConnection {
    const connectionEvents = {
      onData: handleData,
      onClosed: (error: string | null) => handleClosed(created, error)
    }
    const created: ReaderConnection =
      path === SIMULATOR_PATH && options.includeSimulator
        ? createSimulatorConnection(connectionEvents)
        : createSerialConnection(path, connectionEvents)
    return created
  }

  async function close(): Promise<PortStatus> {
    const current = connection
    if (current) await current.close()
    return CLOSED_PORT_STATUS
  }

  function open(path: string): Promise<PortStatus> {
    const result = openQueue.then(() => openNow(path))
    openQueue = result.catch(() => undefined)
    return result
  }

  async function openNow(path: string): Promise<PortStatus> {
    const available = await listPorts()
    if (!available.some((port) => port.path === path)) {
      throw new Error(`El puerto ${path} ya no está disponible.`)
    }

    await close()

    const next = createConnection(path)
    await next.open()
    connection = next
    pending = ''
    openPortMisses = 0

    const status: PortStatus = { isOpen: true, path, error: null }
    events.onStatus(status)
    return status
  }

  async function sendAck(isNewKey: boolean): Promise<void> {
    if (!connection) throw new Error('No hay ningún puerto abierto.')
    await connection.writeByte(isNewKey ? ACK_NEW_KEY : ACK_DUPLICATE_KEY)
  }

  async function pollPorts(): Promise<void> {
    try {
      const ports = await listPorts()
      // Backup for drivers that keep reading "nothing" after an unplug instead of failing.
      const isOpenPortMissing =
        connection !== null && !ports.some((port) => port.path === connection?.path)
      openPortMisses = isOpenPortMissing ? openPortMisses + 1 : 0
      if (connection && openPortMisses >= MISSES_BEFORE_DISCONNECT) {
        openPortMisses = 0
        connection.abort(DISCONNECTED_MESSAGE)
      }
      const snapshot = JSON.stringify(ports)
      if (snapshot === lastPortsSnapshot) return
      lastPortsSnapshot = snapshot
      events.onPortsChanged(ports)
    } catch {
      // A one-off failure while listing is harmless: it is retried on the next cycle.
    }
  }

  return {
    listPorts,
    open,
    close,
    sendAck,
    startWatchingPorts: () => {
      if (watcher) return
      watcher = setInterval(() => void pollPorts(), PORT_POLL_INTERVAL_MS)
    },
    dispose: async () => {
      if (watcher) clearInterval(watcher)
      watcher = null
      await close()
    }
  }
}
