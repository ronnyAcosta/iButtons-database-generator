import { INVALID_HANDLE, kernel32, ptr, wideString } from './ffi'

const GENERIC_READ_WRITE = 0xc0000000
const OPEN_EXISTING = 3
const ERROR_FILE_NOT_FOUND = 2
const ERROR_ACCESS_DENIED = 5
const PURGE_RX_TX_CLEAR = 0x0004 | 0x0008
const DCB_SIZE = 28
const READ_BUFFER_BYTES = 512
/** ReadFile returns right away with whatever has arrived (MAXDWORD, 0, 0). */
const READ_RETURNS_IMMEDIATELY = 0xffffffff
const WRITE_TIMEOUT_MS = 1000

/** Prefix that lets CreateFile open any COM port, including COM10 and above. */
const DEVICE_PREFIX = '\\\\.\\'

export interface SerialHandle {
  /** Bytes received since the last call (may be empty). `null` if the device is gone. */
  read(): Uint8Array | null
  write(bytes: Uint8Array): void
  close(): void
}

function openError(path: string, code: number): Error {
  if (code === ERROR_FILE_NOT_FOUND) return new Error(`No se encontró el puerto ${path}.`)
  if (code === ERROR_ACCESS_DENIED) {
    return new Error(`El puerto ${path} está en uso por otra aplicación.`)
  }
  return new Error(`No se pudo abrir el puerto ${path} (error ${code}).`)
}

/** Opens a COM port as 8N1 at the given speed, with DTR and RTS on. */
export function openSerialPort(path: string, baudRate: number): SerialHandle {
  const handle = kernel32.CreateFileW(
    ptr(wideString(DEVICE_PREFIX + path)),
    GENERIC_READ_WRITE,
    0,
    null,
    OPEN_EXISTING,
    0,
    null
  )
  if (handle === INVALID_HANDLE) throw openError(path, kernel32.GetLastError())

  try {
    configure(handle, baudRate)
  } catch (error) {
    kernel32.CloseHandle(handle)
    throw error
  }

  const readBuffer = new Uint8Array(READ_BUFFER_BYTES)
  const transferred = new Uint32Array(1)
  let isOpen = true

  return {
    read: () => {
      if (!isOpen) return null
      if (!kernel32.ReadFile(handle, ptr(readBuffer), readBuffer.length, ptr(transferred), null)) {
        return null
      }
      return readBuffer.slice(0, transferred[0])
    },
    write: (bytes) => {
      if (!isOpen) throw new Error('El puerto está cerrado.')
      const ok = kernel32.WriteFile(handle, ptr(bytes), bytes.length, ptr(transferred), null)
      if (!ok || transferred[0] !== bytes.length) {
        throw new Error(`No se pudo escribir en el puerto (error ${kernel32.GetLastError()}).`)
      }
    },
    close: () => {
      if (!isOpen) return
      isOpen = false
      kernel32.CloseHandle(handle)
    }
  }
}

function configure(handle: bigint, baudRate: number): void {
  const dcb = new Uint8Array(DCB_SIZE)
  new DataView(dcb.buffer).setUint32(0, DCB_SIZE, true)
  const settings = `baud=${baudRate} parity=N data=8 stop=1 dtr=on rts=on`
  if (
    !kernel32.BuildCommDCBW(ptr(wideString(settings)), ptr(dcb)) ||
    !kernel32.SetCommState(handle, ptr(dcb))
  ) {
    throw new Error(`No se pudo configurar el puerto (error ${kernel32.GetLastError()}).`)
  }

  // COMMTIMEOUTS: ReadInterval, ReadMultiplier, ReadConstant, WriteMultiplier, WriteConstant
  const timeouts = new Uint32Array([READ_RETURNS_IMMEDIATELY, 0, 0, 0, WRITE_TIMEOUT_MS])
  if (!kernel32.SetCommTimeouts(handle, ptr(timeouts))) {
    throw new Error(`No se pudo configurar el puerto (error ${kernel32.GetLastError()}).`)
  }
  kernel32.PurgeComm(handle, PURGE_RX_TX_CLEAR)
}
