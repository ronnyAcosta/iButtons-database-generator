/**
 * BUN process (Electrobun's equivalent of Electron's "main"). It creates the
 * window and is the only part allowed to touch the hardware (serial port) and
 * the disk. The UI (React) runs inside the window's webview (WebView2) and talks
 * to this process over Electrobun's typed RPC.
 */
import { existsSync } from 'node:fs'
import Electrobun, { BrowserWindow, Screen, Updater, Utils } from 'electrobun/bun'
import { createRpc, type AppRpc } from './rpc'
import { createReaderService } from './serial/reader'
import { centerInWorkArea, windowIconSource } from './win32/format'
import { findOwnWindow, setWindowIconFromExecutable } from './win32/window'

const WINDOW_TITLE = 'DriverID Database Generator'
const PREFERRED_SIZE = { width: 1120, height: 760 }
/** Vite dev server: in development the page is served from here, with HMR. */
const DEV_SERVER_URL = 'http://localhost:5173'
const BUNDLED_VIEW_URL = 'views://mainview/index.html'
const DEV_SERVER_PROBE_TIMEOUT_MS = 1000

const isDev = (await Updater.localInfo.channel()) === 'dev'

let mainWindow: BrowserWindow<AppRpc> | null = null

const reader = createReaderService(
  {
    onPortsChanged: (ports) => mainWindow?.webview.rpc?.send.portsChanged(ports),
    onStatus: (status) => mainWindow?.webview.rpc?.send.portStatus(status),
    onKeyRead: (id) => mainWindow?.webview.rpc?.send.keyRead(id)
  },
  // The simulator only shows up in development, or when requested via the env variable.
  { includeSimulator: isDev || process.env['DRIVERID_SIMULATOR'] === '1' }
)

/** In development, uses the Vite dev server if it is running; otherwise the bundled page. */
async function resolveViewUrl(): Promise<string> {
  if (!isDev) return BUNDLED_VIEW_URL
  try {
    await fetch(DEV_SERVER_URL, {
      method: 'HEAD',
      signal: AbortSignal.timeout(DEV_SERVER_PROBE_TIMEOUT_MS)
    })
    return DEV_SERVER_URL
  } catch {
    return BUNDLED_VIEW_URL
  }
}

const rpc = createRpc({ reader, getWindowHandle: () => findOwnWindow(WINDOW_TITLE) })

mainWindow = new BrowserWindow({
  title: WINDOW_TITLE,
  url: await resolveViewUrl(),
  frame: centerInWorkArea(PREFERRED_SIZE, Screen.getPrimaryDisplay().workArea),
  rpc
})

// If the page reloads (for example with HMR), its state goes back to "port
// closed". The port is actually closed so both sides agree and Windows does not
// keep it locked ("Access denied" on the next attempt).
mainWindow.webview.on('dom-ready', () => {
  void reader.close().catch(() => undefined)
  // The window certainly exists by now. Repeating it on a reload is harmless.
  const hwnd = findOwnWindow(WINDOW_TITLE)
  if (hwnd) setWindowIconFromExecutable(hwnd, windowIconSource(process.execPath, existsSync))
})

reader.startWatchingPorts()

// The port is closed before quitting. `before-quit` does not wait for promises,
// so the quit is cancelled, the port is closed, and the quit is requested again.
let isPortReleased = false
Electrobun.events.on('before-quit', (event: { response: { allow: boolean } }) => {
  if (isPortReleased) return
  event.response = { allow: false }
  void reader
    .dispose()
    .catch(() => undefined)
    .finally(() => {
      isPortReleased = true
      Utils.quit()
    })
})
