import { writeFile } from 'node:fs/promises'
import type { SaveFileRequest, SaveFileResult } from '@shared/ipc'
import { showSaveDialog } from './win32/save-dialog'

/** Shows the native "Save as" dialog and writes the bytes to the chosen path. */
export async function saveFile(owner: bigint, request: SaveFileRequest): Promise<SaveFileResult> {
  const filePath = showSaveDialog({
    owner,
    defaultName: request.defaultName,
    filters: request.filters
  })
  if (!filePath) return { filePath: null }

  await writeFile(filePath, request.bytes)
  return { filePath }
}
