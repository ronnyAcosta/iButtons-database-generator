/**
 * Electron MAIN process: this is Node.js. It creates the window and is the only
 * one allowed to touch the hardware (serial port) and the disk. The UI (React)
 * lives in another process, the renderer, and talks to this one over IPC.
 */
import { app, shell, BrowserWindow, nativeTheme } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { IPC } from '@shared/ipc'
import { registerIpcHandlers } from './ipc'
import { createReaderService } from './serial/reader'

const APP_USER_MODEL_ID = 'com.ronnyacosta.driverid-database-generator'

/** Same as `--background` in main.css, so the window does not flash before the page paints. */
const WINDOW_BACKGROUND = { light: '#f3f1ec', dark: '#16181d' }

let mainWindow: BrowserWindow | null = null

/** Sends an event to the renderer, if the window is still alive. */
function sendToRenderer(channel: string, payload: unknown): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload)
  }
}

const reader = createReaderService(
  {
    onPortsChanged: (ports) => sendToRenderer(IPC.portsChanged, ports),
    onStatus: (status) => sendToRenderer(IPC.portStatus, status),
    onKeyRead: (id) => sendToRenderer(IPC.keyRead, id)
  },
  // The simulator only shows up in development, or when requested via the env variable.
  { includeSimulator: is.dev || process.env['DRIVERID_SIMULATOR'] === '1' }
)

function createWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1120,
    height: 760,
    minWidth: 920,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    title: 'DriverID Database Generator',
    backgroundColor: nativeTheme.shouldUseDarkColors
      ? WINDOW_BACKGROUND.dark
      : WINDOW_BACKGROUND.light,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  window.on('ready-to-show', () => window.show())

  // Keeps the native background in step with the theme (visible while resizing).
  const syncBackground = (): void =>
    window.setBackgroundColor(
      nativeTheme.shouldUseDarkColors ? WINDOW_BACKGROUND.dark : WINDOW_BACKGROUND.light
    )
  nativeTheme.on('updated', syncBackground)
  window.on('closed', () => nativeTheme.off('updated', syncBackground))

  // If the renderer reloads (for example with HMR), its state goes back to
  // "port closed". The port is actually closed so both sides agree and Windows
  // does not keep it locked ("Access denied" on the next attempt).
  window.webContents.on('did-start-loading', () => void reader.close().catch(() => undefined))

  window.webContents.setWindowOpenHandler((details) => {
    if (details.url.startsWith('https://')) void shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    void window.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void window.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return window
}

function getMainWindow(): BrowserWindow {
  if (!mainWindow || mainWindow.isDestroyed()) throw new Error('La ventana no está disponible.')
  return mainWindow
}

void app.whenReady().then(() => {
  electronApp.setAppUserModelId(APP_USER_MODEL_ID)

  // F12 opens DevTools in development; Ctrl+R is ignored in production.
  app.on('browser-window-created', (_, window) => optimizer.watchWindowShortcuts(window))

  registerIpcHandlers(reader, getMainWindow)
  mainWindow = createWindow()
  reader.startWatchingPorts()
})

app.on('window-all-closed', () => app.quit())

// The port is closed before quitting. `before-quit` does not wait for promises,
// so the quit is cancelled, the port is closed, and the quit is requested again.
let isPortReleased = false
app.on('before-quit', (event) => {
  if (isPortReleased) return
  event.preventDefault()
  void reader
    .dispose()
    .catch(() => undefined)
    .finally(() => {
      isPortReleased = true
      app.quit()
    })
})
