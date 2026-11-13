import { BrowserWindow, ipcMain, nativeTheme } from 'electron'
import { z } from 'zod'
import { IPC, THEME_PREFERENCES, type IpcResult, type ThemePreference } from '@shared/ipc'
import { saveFile } from './files'
import type { ReaderService } from './serial/reader'

const MAX_FILE_BYTES = 50 * 1024 * 1024

// Whatever comes from the renderer is validated like any other external data.
const portPathSchema = z.string().min(1).max(260)
const ackSchema = z.boolean()
const themeSchema = z.enum(THEME_PREFERENCES as [ThemePreference, ...ThemePreference[]])
const saveFileSchema = z.object({
  defaultName: z.string().min(1).max(255),
  filters: z.array(
    z.object({ name: z.string().max(100), extensions: z.array(z.string().max(20)).max(10) })
  ),
  bytes: z
    .instanceof(Uint8Array)
    .refine((bytes) => bytes.byteLength <= MAX_FILE_BYTES, 'El archivo es demasiado grande.')
})

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Error inesperado.'
}

/**
 * Registers a request/response channel. Errors are not thrown across IPC:
 * they are returned as `{ ok: false, error }` so the UI can show them.
 */
function handle<T>(channel: string, handler: (payload: unknown) => Promise<T>): void {
  ipcMain.handle(channel, async (_event, payload: unknown): Promise<IpcResult<T>> => {
    try {
      return { ok: true, data: await handler(payload) }
    } catch (error) {
      return { ok: false, error: errorMessage(error) }
    }
  })
}

export function registerIpcHandlers(reader: ReaderService, getWindow: () => BrowserWindow): void {
  handle(IPC.listPorts, () => reader.listPorts())
  handle(IPC.openPort, (payload) => reader.open(portPathSchema.parse(payload)))
  handle(IPC.closePort, () => reader.close())
  handle(IPC.sendAck, async (payload) => {
    await reader.sendAck(ackSchema.parse(payload))
    return null
  })
  handle(IPC.saveFile, (payload) => saveFile(getWindow(), saveFileSchema.parse(payload)))
  // `themeSource` changes the window's title bar and what the renderer sees in
  // `prefers-color-scheme`; 'system' goes back to following Windows.
  handle(IPC.setTheme, async (payload) => {
    nativeTheme.themeSource = themeSchema.parse(payload)
    return null
  })
}
