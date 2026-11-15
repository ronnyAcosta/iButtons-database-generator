import { BrowserView, type BunRpc } from 'electrobun/bun'
import { z } from 'zod'
import { base64ToBytes } from '@shared/base64'
import {
  THEME_PREFERENCES,
  type DriverIdRpcSchema,
  type IpcResult,
  type ThemePreference
} from '@shared/ipc'
import { saveFile } from './files'
import type { ReaderService } from './serial/reader'
import { shouldUseDarkTitleBar } from './win32/format'
import { isSystemDark, setDarkTitleBar } from './win32/window'

const MAX_FILE_BYTES = 50 * 1024 * 1024
/** Base64 grows 4/3 over the raw size. */
const MAX_BASE64_CHARS = Math.ceil(MAX_FILE_BYTES / 3) * 4

// Whatever comes from the webview is validated like any other external data.
const openPortSchema = z.object({ path: z.string().min(1).max(260) })
const ackSchema = z.object({ isNewKey: z.boolean() })
const themeSchema = z.object({
  preference: z.enum(THEME_PREFERENCES as [ThemePreference, ...ThemePreference[]])
})
/** NUL, ';' and '|' would break the NUL- and semicolon-separated filter of the dialog. */
const NUL = String.fromCharCode(0)
const isSafeFilterText = (text: string): boolean => !text.includes(NUL) && !/[;|]/.test(text)
const FILTER_EXTENSION = /^([A-Za-z0-9]+|\*)$/
const saveFileSchema = z.object({
  defaultName: z.string().min(1).max(255).refine(isSafeFilterText),
  filters: z
    .array(
      z.object({
        name: z.string().max(100).refine(isSafeFilterText),
        extensions: z.array(z.string().max(20).regex(FILTER_EXTENSION)).max(10)
      })
    )
    .max(10),
  bytesBase64: z.string().max(MAX_BASE64_CHARS, 'El archivo es demasiado grande.')
})

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Error inesperado.'
}

/**
 * Runs a request handler. Errors are not thrown across RPC: they are returned
 * as `{ ok: false, error }` so the UI can show them.
 */
async function respond<T>(handler: () => T | Promise<T>): Promise<IpcResult<T>> {
  try {
    return { ok: true, data: await handler() }
  } catch (error) {
    return { ok: false, error: errorMessage(error) }
  }
}

export interface RpcContext {
  reader: ReaderService
  /** Native handle (HWND) of the app window, or null if it does not exist yet. */
  getWindowHandle(): bigint | null
}

export type AppRpc = BunRpc<DriverIdRpcSchema>

/** Request handlers the webview can call (the Bun side of `DriverIdRpcSchema`). */
export function createRpc({ reader, getWindowHandle }: RpcContext): AppRpc {
  return BrowserView.defineRPC<DriverIdRpcSchema>({
    // "Save as" waits for the user, so requests must not time out.
    maxRequestTime: Infinity,
    handlers: {
      requests: {
        listPorts: () => respond(() => reader.listPorts()),
        openPort: (params) => respond(() => reader.open(openPortSchema.parse(params).path)),
        closePort: () => respond(() => reader.close()),
        sendAck: (params) =>
          respond(async () => {
            await reader.sendAck(ackSchema.parse(params).isNewKey)
            return null
          }),
        saveFile: (params) =>
          respond(() => {
            const request = saveFileSchema.parse(params)
            return saveFile(getWindowHandle() ?? 0n, {
              defaultName: request.defaultName,
              filters: request.filters,
              bytes: base64ToBytes(request.bytesBase64)
            })
          }),
        setTheme: (params) =>
          respond(() => {
            const { preference } = themeSchema.parse(params)
            const hwnd = getWindowHandle()
            if (hwnd) setDarkTitleBar(hwnd, shouldUseDarkTitleBar(preference, isSystemDark()))
            return null
          })
      }
    }
  })
}
