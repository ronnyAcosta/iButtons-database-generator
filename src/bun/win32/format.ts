/**
 * Pure helpers for the Windows API calls. They have no FFI imports, so they can
 * be unit-tested with vitest (which runs on Node, not Bun).
 */
import type { FileFilter, ThemePreference } from '@shared/ipc'

const NUL = '\0'

/**
 * Filter string for the "Save as" dialog: "name\0pattern\0" pairs ended by an
 * extra NUL, for example "Excel\0*.xlsx\0\0".
 */
export function buildDialogFilter(filters: readonly FileFilter[]): string {
  const pairs = filters.map((filter) => {
    const pattern = filter.extensions.map((ext) => (ext === '*' ? '*.*' : `*.${ext}`)).join(';')
    return `${filter.name}${NUL}${pattern}${NUL}`
  })
  return `${pairs.join('')}${NUL}${pairs.length === 0 ? NUL : ''}`
}

/** Extension the dialog appends when the user types a name without one. */
export function defaultExtension(filters: readonly FileFilter[]): string | null {
  const first = filters[0]?.extensions[0]
  return first && first !== '*' ? first : null
}

export interface UsbIds {
  vendorId: string | null
  productId: string | null
}

/** Reads VID/PID from a device instance id such as "USB\VID_1A86&PID_7523\...". */
export function parseUsbIds(instanceId: string): UsbIds {
  return {
    vendorId: /VID_([0-9A-F]{4})/i.exec(instanceId)?.[1].toLowerCase() ?? null,
    productId: /PID_([0-9A-F]{4})/i.exec(instanceId)?.[1].toLowerCase() ?? null
  }
}

/** Normalized "COMn" name, or null for anything that is not a COM port (LPT1…). */
export function comPortPath(portName: string): string | null {
  return /^COM\d+$/i.test(portName) ? portName.toUpperCase() : null
}

export function shouldUseDarkTitleBar(preference: ThemePreference, isSystemDark: boolean): boolean {
  return preference === 'system' ? isSystemDark : preference === 'dark'
}

export interface Size {
  width: number
  height: number
}

export interface Rect extends Size {
  x: number
  y: number
}

/** Centers a window in the screen's work area, shrinking it if it does not fit. */
export function centerInWorkArea(preferred: Size, workArea: Rect): Rect {
  if (workArea.width <= 0 || workArea.height <= 0) return { x: 0, y: 0, ...preferred }
  const width = Math.min(preferred.width, workArea.width)
  const height = Math.min(preferred.height, workArea.height)
  return {
    x: workArea.x + Math.round((workArea.width - width) / 2),
    y: workArea.y + Math.round((workArea.height - height) / 2),
    width,
    height
  }
}

/**
 * Executable to take the window icon from: launcher.exe, next to bun.exe.
 *
 * bun.exe keeps Bun's own icon group first, and rcedit's new group comes
 * second; the first one ends up pointing at the new 16 px image only, so
 * Windows stretches it for the taskbar. launcher.exe has just our group.
 */
export function windowIconSource(
  executablePath: string,
  fileExists: (path: string) => boolean
): string {
  const launcherPath = executablePath.replace(/[^\\/]+$/, 'launcher.exe')
  return fileExists(launcherPath) ? launcherPath : executablePath
}
