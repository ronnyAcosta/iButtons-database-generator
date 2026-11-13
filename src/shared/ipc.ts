/**
 * Contract between the main process and the renderer. All three sides import
 * it (main, preload and renderer), so only types and constants belong here.
 */

/** IPC channel names. */
export const IPC = {
  // Request with response (ipcRenderer.invoke ↔ ipcMain.handle)
  listPorts: 'serial:list-ports',
  openPort: 'serial:open',
  closePort: 'serial:close',
  sendAck: 'serial:ack',
  saveFile: 'file:save',
  setTheme: 'theme:set',
  // Events main pushes to the renderer (webContents.send → ipcRenderer.on)
  portsChanged: 'serial:ports-changed',
  portStatus: 'serial:status',
  keyRead: 'serial:key-read'
} as const

export interface ReaderPort {
  /** Port path, for example "COM5". */
  path: string
  label: string
  isSimulator: boolean
}

export interface PortStatus {
  isOpen: boolean
  path: string | null
  /** Reason when the port closed on its own (disconnection or error); otherwise null. */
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
  /** Path the file was saved to, or null if the user cancelled the dialog. */
  filePath: string | null
}

/** Color theme chosen by the user; 'system' follows Windows. */
export type ThemePreference = 'system' | 'light' | 'dark'

export const THEME_PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark']

export type Unsubscribe = () => void

/** What the preload exposes to the renderer as `window.api`. */
export interface ReaderApi {
  listPorts(): Promise<IpcResult<ReaderPort[]>>
  openPort(path: string): Promise<IpcResult<PortStatus>>
  closePort(): Promise<IpcResult<PortStatus>>
  /** Replies to the reader: `true` = new key (green LED), `false` = duplicate (red LED). */
  sendAck(isNewKey: boolean): Promise<IpcResult<null>>
  saveFile(request: SaveFileRequest): Promise<IpcResult<SaveFileResult>>
  /** Tells main which theme to use (window title bar and `prefers-color-scheme`). */
  setTheme(preference: ThemePreference): Promise<IpcResult<null>>
  onPortsChanged(callback: (ports: ReaderPort[]) => void): Unsubscribe
  onPortStatus(callback: (status: PortStatus) => void): Unsubscribe
  onKeyRead(callback: (id: string) => void): Unsubscribe
}
