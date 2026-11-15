import type { FileFilter } from '@shared/ipc'
import { addressOf, comdlg32, readWideString, wideString } from './ffi'
import { buildDialogFilter, defaultExtension } from './format'

/** sizeof(OPENFILENAMEW) on 64-bit Windows, and the offsets of the fields used. */
const OPENFILENAME_SIZE = 152
const OFFSET = {
  structSize: 0,
  owner: 8,
  filter: 24,
  filterIndex: 44,
  file: 48,
  maxFile: 56,
  flags: 96,
  defaultExtension: 104
} as const

// OFN_OVERWRITEPROMPT | OFN_HIDEREADONLY | OFN_NOCHANGEDIR | OFN_PATHMUSTEXIST | OFN_EXPLORER
const FLAGS = 0x2 | 0x4 | 0x8 | 0x800 | 0x80000
/** No-op whose only job is to make its arguments reachable up to this point. */
function keepAlive(...buffers: unknown[]): void {
  void buffers
}

/** Room for long paths in the returned file name. */
const MAX_PATH_CHARS = 32768

export interface SaveDialogOptions {
  /** Window the dialog is modal to; 0n for none. */
  owner: bigint
  defaultName: string
  filters: readonly FileFilter[]
}

/**
 * Native "Save as" dialog. Returns the chosen path, or null if cancelled.
 * It is modal: this call blocks until the user closes it.
 */
export function showSaveDialog(options: SaveDialogOptions): string | null {
  const filter = wideString(buildDialogFilter(options.filters))
  const extension = defaultExtension(options.filters)
  const extensionBuffer = extension ? wideString(extension) : null
  const fileBuffer = new Uint8Array(MAX_PATH_CHARS * 2)
  fileBuffer.set(wideString(options.defaultName.slice(0, MAX_PATH_CHARS - 1)))

  const struct = new Uint8Array(OPENFILENAME_SIZE)
  const view = new DataView(struct.buffer)
  view.setUint32(OFFSET.structSize, OPENFILENAME_SIZE, true)
  view.setBigInt64(OFFSET.owner, options.owner, true)
  view.setBigUint64(OFFSET.filter, addressOf(filter), true)
  view.setUint32(OFFSET.filterIndex, 1, true)
  view.setBigUint64(OFFSET.file, addressOf(fileBuffer), true)
  view.setUint32(OFFSET.maxFile, MAX_PATH_CHARS, true)
  view.setUint32(OFFSET.flags, FLAGS, true)
  if (extensionBuffer) view.setBigUint64(OFFSET.defaultExtension, addressOf(extensionBuffer), true)

  const accepted = comdlg32.GetSaveFileNameW(struct)
  // The struct only holds raw addresses of these buffers: keep them referenced
  // until the dialog has returned so the GC cannot free them in the meantime.
  keepAlive(filter, extensionBuffer, fileBuffer)
  if (accepted) return readWideString(fileBuffer)

  const error = comdlg32.CommDlgExtendedError()
  if (error === 0) return null // the user cancelled
  throw new Error(`No se pudo abrir el diálogo para guardar (error 0x${error.toString(16)}).`)
}
