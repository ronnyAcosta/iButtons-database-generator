/**
 * Contrato entre el proceso main y el renderer. Lo importan los tres lados
 * (main, preload y renderer), así que aquí solo van tipos y constantes.
 */

/** Nombres de los canales IPC. */
export const IPC = {
  // Petición con respuesta (ipcRenderer.invoke ↔ ipcMain.handle)
  listPorts: 'serial:list-ports',
  openPort: 'serial:open',
  closePort: 'serial:close',
  sendAck: 'serial:ack',
  saveFile: 'file:save',
  // Eventos que main empuja al renderer (webContents.send → ipcRenderer.on)
  portsChanged: 'serial:ports-changed',
  portStatus: 'serial:status',
  keyRead: 'serial:key-read'
} as const

export interface ReaderPort {
  /** Ruta del puerto, por ejemplo "COM5". */
  path: string
  label: string
  isSimulator: boolean
}

export interface PortStatus {
  isOpen: boolean
  path: string | null
  /** Motivo cuando el puerto se cerró solo (desconexión o error); si no, null. */
  error: string | null
}

export const CLOSED_PORT_STATUS: PortStatus = { isOpen: false, path: null, error: null }

export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: string }

export interface FileFilter {
  name: string
  extensions: string[]
}

export interface SaveFileRequest {
  defaultName: string
  filters: FileFilter[]
  bytes: Uint8Array
}

export interface SaveFileResult {
  /** Ruta donde se guardó, o null si el usuario canceló el diálogo. */
  filePath: string | null
}

export type Unsubscribe = () => void

/** Lo que el preload expone al renderer como `window.api`. */
export interface ReaderApi {
  listPorts(): Promise<IpcResult<ReaderPort[]>>
  openPort(path: string): Promise<IpcResult<PortStatus>>
  closePort(): Promise<IpcResult<PortStatus>>
  /** Le responde al lector: `true` = llave nueva (LED verde), `false` = duplicada (LED rojo). */
  sendAck(isNewKey: boolean): Promise<IpcResult<null>>
  saveFile(request: SaveFileRequest): Promise<IpcResult<SaveFileResult>>
  onPortsChanged(callback: (ports: ReaderPort[]) => void): Unsubscribe
  onPortStatus(callback: (status: PortStatus) => void): Unsubscribe
  onKeyRead(callback: (id: string) => void): Unsubscribe
}
