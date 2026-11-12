/**
 * Proceso MAIN de Electron: es Node.js. Crea la ventana y es el único que
 * puede tocar el hardware (puerto serial) y el disco. La interfaz (React) vive
 * en otro proceso, el renderer, y habla con este por IPC.
 */
import { app, shell, BrowserWindow } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { IPC } from '@shared/ipc'
import { registerIpcHandlers } from './ipc'
import { createReaderService } from './serial/reader'

const APP_USER_MODEL_ID = 'com.ronnyacosta.driverid-database-generator'

let mainWindow: BrowserWindow | null = null

/** Manda un evento al renderer, si la ventana sigue viva. */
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
  // El simulador solo aparece en desarrollo, o si se pide con la variable de entorno.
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
    backgroundColor: '#f3f1ec',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  window.on('ready-to-show', () => window.show())

  // Si el renderer se recarga (por ejemplo con HMR), su estado vuelve a
  // "puerto cerrado". Se cierra de verdad para que ambos lados coincidan y
  // Windows no deje el puerto tomado ("Access denied" en el siguiente intento).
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

  // F12 abre DevTools en desarrollo; en producción se ignora Ctrl+R.
  app.on('browser-window-created', (_, window) => optimizer.watchWindowShortcuts(window))

  registerIpcHandlers(reader, getMainWindow)
  mainWindow = createWindow()
  reader.startWatchingPorts()
})

app.on('window-all-closed', () => app.quit())

// Antes de salir se cierra el puerto. `before-quit` no espera promesas, así
// que se cancela la salida, se cierra y se vuelve a pedir.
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
