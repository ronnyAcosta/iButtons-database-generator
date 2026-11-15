import { advapi32, dwmapi, ptr, shell32, user32, wideString } from './ffi'

const DWMWA_USE_IMMERSIVE_DARK_MODE = 20
const S_OK = 0
// SWP_NOSIZE | SWP_NOMOVE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED
const SWP_REFRESH_FRAME = 0x0001 | 0x0002 | 0x0004 | 0x0010 | 0x0020

const WM_SETICON = 0x0080
const ICON_SMALL = 0n
const ICON_BIG = 1n

/** HKEY_CURRENT_USER, sign-extended to 64 bits as Windows defines it. */
const HKEY_CURRENT_USER = -2147483647n
const RRF_RT_REG_DWORD = 0x10
const ERROR_SUCCESS = 0
const PERSONALIZE_KEY = wideString(
  'Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize'
)
const APPS_USE_LIGHT_THEME = wideString('AppsUseLightTheme')

/** Top-level window of this process with the given title, or null. */
export function findOwnWindow(title: string): bigint | null {
  const wideTitle = wideString(title)
  const processId = new Uint32Array(1)
  let hwnd = 0n
  for (;;) {
    hwnd = user32.FindWindowExW(0n, hwnd, null, ptr(wideTitle))
    if (hwnd === 0n) return null
    user32.GetWindowThreadProcessId(hwnd, ptr(processId))
    if (processId[0] === process.pid) return hwnd
  }
}

/** Dark or light title bar (Windows 10 20H1 and later). */
export function setDarkTitleBar(hwnd: bigint, dark: boolean): void {
  const value = Int32Array.of(dark ? 1 : 0)
  const result = dwmapi.DwmSetWindowAttribute(hwnd, DWMWA_USE_IMMERSIVE_DARK_MODE, ptr(value), 4)
  if (result !== S_OK) {
    throw new Error(`No se pudo cambiar la barra de título (0x${(result >>> 0).toString(16)}).`)
  }
  // Without this the title bar keeps its old color until the window is repainted.
  user32.SetWindowPos(hwnd, 0n, 0, 0, 0, 0, SWP_REFRESH_FRAME)
}

/** Whether Windows apps use the dark theme (Settings → Personalization → Colors). */
export function isSystemDark(): boolean {
  const value = new Uint32Array(1)
  const size = Uint32Array.of(4)
  const status = advapi32.RegGetValueW(
    HKEY_CURRENT_USER,
    ptr(PERSONALIZE_KEY),
    ptr(APPS_USE_LIGHT_THEME),
    RRF_RT_REG_DWORD,
    null,
    ptr(value),
    ptr(size)
  )
  // Missing value (older Windows): light, which is the Windows default.
  return status === ERROR_SUCCESS && value[0] === 0
}

/** Icons taken from the executable, extracted once (Windows does not free them for us). */
let executableIcons: { large: bigint; small: bigint } | null = null

function loadExecutableIcons(executablePath: string): { large: bigint; small: bigint } {
  if (executableIcons) return executableIcons
  const large = new BigInt64Array(1)
  const small = new BigInt64Array(1)
  const path = wideString(executablePath)
  shell32.ExtractIconExW(ptr(path), 0, ptr(large), ptr(small), 1)
  executableIcons = { large: large[0], small: small[0] }
  return executableIcons
}

/**
 * Uses the executable's own icon (embedded at build time) for the window's
 * title bar and taskbar button. Electrobun leaves the default Windows icon.
 */
export function setWindowIconFromExecutable(hwnd: bigint, executablePath: string): void {
  const { large, small } = loadExecutableIcons(executablePath)
  // An executable without an icon gives 0: the default icon stays.
  if (large) user32.SendMessageW(hwnd, WM_SETICON, ICON_BIG, large)
  if (small) user32.SendMessageW(hwnd, WM_SETICON, ICON_SMALL, small)
}
