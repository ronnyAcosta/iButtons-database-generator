/**
 * Bindings to the Windows API through `bun:ffi`. Bun calls these DLL functions
 * directly, with no native module to compile or ship.
 *
 * Why not the `serialport` package: on Windows its read and write callbacks rely
 * on Node's libuv event loop, which Bun does not run, so they never fire.
 *
 * Handles (HANDLE, HWND, HKEY, HDEVINFO) are passed as i64 so that
 * INVALID_HANDLE_VALUE comes back as -1n.
 */
import { dlopen, FFIType, ptr } from 'bun:ffi'

const { i32, u32, i64, u64, ptr: pointer } = FFIType

export const kernel32 = dlopen('kernel32.dll', {
  CreateFileW: { args: [pointer, u32, u32, pointer, u32, u32, pointer], returns: i64 },
  BuildCommDCBW: { args: [pointer, pointer], returns: i32 },
  SetCommState: { args: [i64, pointer], returns: i32 },
  SetCommTimeouts: { args: [i64, pointer], returns: i32 },
  PurgeComm: { args: [i64, u32], returns: i32 },
  ReadFile: { args: [i64, pointer, u32, pointer, pointer], returns: i32 },
  WriteFile: { args: [i64, pointer, u32, pointer, pointer], returns: i32 },
  CloseHandle: { args: [i64], returns: i32 },
  GetLastError: { args: [], returns: u32 }
}).symbols

export const user32 = dlopen('user32.dll', {
  FindWindowExW: { args: [i64, i64, pointer, pointer], returns: i64 },
  GetWindowThreadProcessId: { args: [i64, pointer], returns: u32 },
  SetWindowPos: { args: [i64, i64, i32, i32, i32, i32, u32], returns: i32 },
  SendMessageW: { args: [i64, u32, u64, i64], returns: i64 }
}).symbols

export const shell32 = dlopen('shell32.dll', {
  ExtractIconExW: { args: [pointer, i32, pointer, pointer, u32], returns: u32 }
}).symbols

export const dwmapi = dlopen('dwmapi.dll', {
  DwmSetWindowAttribute: { args: [i64, u32, pointer, u32], returns: i32 }
}).symbols

export const setupapi = dlopen('setupapi.dll', {
  SetupDiGetClassDevsW: { args: [pointer, pointer, i64, u32], returns: i64 },
  SetupDiEnumDeviceInfo: { args: [i64, u32, pointer], returns: i32 },
  SetupDiGetDeviceInstanceIdW: { args: [i64, pointer, pointer, u32, pointer], returns: i32 },
  SetupDiOpenDevRegKey: { args: [i64, pointer, u32, u32, u32, u32], returns: i64 },
  SetupDiDestroyDeviceInfoList: { args: [i64], returns: i32 }
}).symbols

export const advapi32 = dlopen('advapi32.dll', {
  RegQueryValueExW: { args: [i64, pointer, pointer, pointer, pointer, pointer], returns: i32 },
  RegGetValueW: { args: [i64, pointer, pointer, u32, pointer, pointer, pointer], returns: i32 },
  RegCloseKey: { args: [i64], returns: i32 }
}).symbols

export const comdlg32 = dlopen('comdlg32.dll', {
  GetSaveFileNameW: { args: [pointer], returns: i32 },
  CommDlgExtendedError: { args: [], returns: u32 }
}).symbols

export const INVALID_HANDLE = -1n

/** NUL-terminated UTF-16 string, as the "W" Windows functions expect. */
export function wideString(text: string): Uint8Array {
  const chars = new Uint16Array(text.length + 1)
  for (let index = 0; index < text.length; index++) chars[index] = text.charCodeAt(index)
  return new Uint8Array(chars.buffer)
}

/** Reads a UTF-16 string from a buffer, up to the first NUL. */
export function readWideString(buffer: Uint8Array): string {
  const chars = new Uint16Array(buffer.buffer, buffer.byteOffset, Math.floor(buffer.byteLength / 2))
  const end = chars.indexOf(0)
  return String.fromCharCode(...chars.subarray(0, end < 0 ? chars.length : end))
}

/** Address of a buffer, to store it inside a struct that Windows reads. */
export function addressOf(buffer: Uint8Array): bigint {
  return BigInt(ptr(buffer))
}

export { ptr }
