import { BrowserWindow, ipcMain } from 'electron'
import { z } from 'zod'
import { IPC, type IpcResult } from '@shared/ipc'
import { saveFile } from './files'
import type { ReaderService } from './serial/reader'

const MAX_FILE_BYTES = 50 * 1024 * 1024

// Lo que llega del renderer se valida igual que cualquier dato externo.
const portPathSchema = z.string().min(1).max(260)
const ackSchema = z.boolean()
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
 * Registra un canal de petición/respuesta. Los errores no se lanzan a través
 * de IPC: se devuelven como `{ ok: false, error }` para que la UI los muestre.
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
}
