import { advapi32, INVALID_HANDLE, ptr, readWideString, setupapi, wideString } from './ffi'
import { comPortPath, parseUsbIds } from './format'

export interface SerialPortInfo {
  /** "COM5" */
  path: string
  /** Lowercase hex, for example "1a86"; null for non-USB ports. */
  vendorId: string | null
  productId: string | null
}

/** GUID_DEVCLASS_PORTS {4D36E978-E325-11CE-BFC1-08002BE10318}, as laid out in memory. */
// prettier-ignore
const GUID_DEVCLASS_PORTS = Uint8Array.of(
  0x78, 0xe9, 0x36, 0x4d, 0x25, 0xe3, 0xce, 0x11, 0xbf, 0xc1, 0x08, 0x00, 0x2b, 0xe1, 0x03, 0x18
)
const DIGCF_PRESENT = 0x2
const DICS_FLAG_GLOBAL = 0x1
const DIREG_DEV = 0x1
const KEY_READ = 0x20019
/** sizeof(SP_DEVINFO_DATA) on 64-bit Windows. */
const DEVINFO_DATA_SIZE = 32
const INSTANCE_ID_CHARS = 512
const PORT_NAME_BYTES = 256
const ERROR_SUCCESS = 0
const PORT_NAME_VALUE = wideString('PortName')

/** Serial ports currently present ("Ports (COM & LPT)" class in Device Manager). */
export function listSerialPorts(): SerialPortInfo[] {
  const deviceSet = setupapi.SetupDiGetClassDevsW(ptr(GUID_DEVCLASS_PORTS), null, 0n, DIGCF_PRESENT)
  if (deviceSet === INVALID_HANDLE) return []

  const ports: SerialPortInfo[] = []
  try {
    for (let index = 0; ; index++) {
      const deviceInfo = new Uint8Array(DEVINFO_DATA_SIZE)
      new DataView(deviceInfo.buffer).setUint32(0, DEVINFO_DATA_SIZE, true)
      if (!setupapi.SetupDiEnumDeviceInfo(deviceSet, index, ptr(deviceInfo))) break

      const path = readPortName(deviceSet, deviceInfo)
      if (path) ports.push({ path, ...parseUsbIds(readInstanceId(deviceSet, deviceInfo)) })
    }
  } finally {
    setupapi.SetupDiDestroyDeviceInfoList(deviceSet)
  }
  return ports
}

function readInstanceId(deviceSet: bigint, deviceInfo: Uint8Array): string {
  const buffer = new Uint8Array(INSTANCE_ID_CHARS * 2)
  const ok = setupapi.SetupDiGetDeviceInstanceIdW(
    deviceSet,
    ptr(deviceInfo),
    ptr(buffer),
    INSTANCE_ID_CHARS,
    null
  )
  return ok ? readWideString(buffer) : ''
}

/** The "PortName" registry value of the device, if it is a COM port. */
function readPortName(deviceSet: bigint, deviceInfo: Uint8Array): string | null {
  const key = setupapi.SetupDiOpenDevRegKey(
    deviceSet,
    ptr(deviceInfo),
    DICS_FLAG_GLOBAL,
    0,
    DIREG_DEV,
    KEY_READ
  )
  if (key === INVALID_HANDLE) return null

  try {
    const data = new Uint8Array(PORT_NAME_BYTES)
    const size = new Uint32Array([data.length])
    const status = advapi32.RegQueryValueExW(
      key,
      ptr(PORT_NAME_VALUE),
      null,
      null,
      ptr(data),
      ptr(size)
    )
    return status === ERROR_SUCCESS ? comPortPath(readWideString(data)) : null
  } finally {
    advapi32.RegCloseKey(key)
  }
}
