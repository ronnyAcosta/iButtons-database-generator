/**
 * Contract between the Bun process and the webview. Both sides import it, so
 * only types and constants belong here.
 */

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
  /** Tells the Bun process which theme to use for the window's title bar. */
  setTheme(preference: ThemePreference): Promise<IpcResult<null>>
  onPortsChanged(callback: (ports: ReaderPort[]) => void): Unsubscribe
  onPortStatus(callback: (status: PortStatus) => void): Unsubscribe
  onKeyRead(callback: (id: string) => void): Unsubscribe
}

/** `SaveFileRequest` as it travels over RPC: messages are JSON, so the bytes go as base64. */
export interface SaveFileWireRequest {
  defaultName: string
  filters: FileFilter[]
  bytesBase64: string
}

type NoMessages = Record<never, unknown>
type NoRequests = Record<never, never>

/**
 * Electrobun RPC schema. `bun` lists what the Bun process answers (requests
 * from the webview); `webview` lists the events Bun pushes to the page.
 */
export interface DriverIdRpcSchema {
  bun: {
    requests: {
      listPorts: { params: Record<string, never>; response: IpcResult<ReaderPort[]> }
      openPort: { params: { path: string }; response: IpcResult<PortStatus> }
      closePort: { params: Record<string, never>; response: IpcResult<PortStatus> }
      sendAck: { params: { isNewKey: boolean }; response: IpcResult<null> }
      saveFile: { params: SaveFileWireRequest; response: IpcResult<SaveFileResult> }
      setTheme: { params: { preference: ThemePreference }; response: IpcResult<null> }
    }
    messages: NoMessages
  }
  webview: {
    requests: NoRequests
    messages: {
      portsChanged: ReaderPort[]
      portStatus: PortStatus
      keyRead: string
    }
  }
}
