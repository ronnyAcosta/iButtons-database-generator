import { writeFile } from 'fs/promises'
import { BrowserWindow, dialog } from 'electron'
import type { SaveFileRequest, SaveFileResult } from '@shared/ipc'

/** Shows the native "Save as" dialog and writes the bytes to the chosen path. */
export async function saveFile(
  window: BrowserWindow,
  request: SaveFileRequest
): Promise<SaveFileResult> {
  const { canceled, filePath } = await dialog.showSaveDialog(window, {
    defaultPath: request.defaultName,
    filters: request.filters
  })

  if (canceled || !filePath) return { filePath: null }

  await writeFile(filePath, request.bytes)
  return { filePath }
}
