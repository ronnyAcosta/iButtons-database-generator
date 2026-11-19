import { describe, expect, it } from 'vitest'
import {
  buildDialogFilter,
  centerInWorkArea,
  comPortPath,
  defaultExtension,
  parseUsbIds,
  shouldUseDarkTitleBar,
  windowIconSource
} from './format'

describe('buildDialogFilter', () => {
  it('joins name/pattern pairs with NUL and ends with a double NUL', () => {
    const filter = buildDialogFilter([{ name: 'Base de datos', extensions: ['bin'] }])
    expect(filter).toBe('Base de datos\0*.bin\0\0')
  })

  it('separates several extensions of one filter with semicolons', () => {
    const filter = buildDialogFilter([
      { name: 'Excel', extensions: ['xlsx', 'xls'] },
      { name: 'Todos', extensions: ['*'] }
    ])
    expect(filter).toBe('Excel\0*.xlsx;*.xls\0Todos\0*.*\0\0')
  })

  it('returns an empty filter when there are none', () => {
    expect(buildDialogFilter([])).toBe('\0\0')
  })
})

describe('defaultExtension', () => {
  it('takes the first extension of the first filter', () => {
    expect(defaultExtension([{ name: 'Excel', extensions: ['xlsx'] }])).toBe('xlsx')
  })

  it('is null when there is no usable extension', () => {
    expect(defaultExtension([])).toBeNull()
    expect(defaultExtension([{ name: 'Todos', extensions: ['*'] }])).toBeNull()
  })
})

describe('parseUsbIds', () => {
  it('reads VID and PID from a USB instance id, in lowercase', () => {
    expect(parseUsbIds('USB\\VID_1A86&PID_7523\\5&2C5E0B2&0&2')).toEqual({
      vendorId: '1a86',
      productId: '7523'
    })
  })

  it('returns nulls for non-USB devices', () => {
    expect(parseUsbIds('ACPI\\PNP0501\\0')).toEqual({ vendorId: null, productId: null })
  })
})

describe('comPortPath', () => {
  it('accepts COM port names', () => {
    expect(comPortPath('COM5')).toBe('COM5')
    expect(comPortPath('com12')).toBe('COM12')
  })

  it('rejects anything else', () => {
    expect(comPortPath('LPT1')).toBeNull()
    expect(comPortPath('')).toBeNull()
    expect(comPortPath('COM')).toBeNull()
  })
})

describe('shouldUseDarkTitleBar', () => {
  it('follows an explicit choice', () => {
    expect(shouldUseDarkTitleBar('dark', false)).toBe(true)
    expect(shouldUseDarkTitleBar('light', true)).toBe(false)
  })

  it('follows Windows for "system"', () => {
    expect(shouldUseDarkTitleBar('system', true)).toBe(true)
    expect(shouldUseDarkTitleBar('system', false)).toBe(false)
  })
})

describe('centerInWorkArea', () => {
  const workArea = { x: 0, y: 0, width: 1920, height: 1040 }

  it('centers the window inside the work area', () => {
    expect(centerInWorkArea({ width: 1120, height: 760 }, workArea)).toEqual({
      x: 400,
      y: 140,
      width: 1120,
      height: 760
    })
  })

  it('respects the work area offset (taskbar on the left or top)', () => {
    const offset = { x: 100, y: 50, width: 1820, height: 990 }
    expect(centerInWorkArea({ width: 1120, height: 760 }, offset)).toEqual({
      x: 450,
      y: 165,
      width: 1120,
      height: 760
    })
  })

  it('shrinks the window to fit a small screen', () => {
    const small = { x: 0, y: 0, width: 1024, height: 700 }
    expect(centerInWorkArea({ width: 1120, height: 760 }, small)).toEqual({
      x: 0,
      y: 0,
      width: 1024,
      height: 700
    })
  })

  it('falls back to the preferred size when the work area is unknown', () => {
    const unknown = { x: 0, y: 0, width: 0, height: 0 }
    expect(centerInWorkArea({ width: 1120, height: 760 }, unknown)).toEqual({
      x: 0,
      y: 0,
      width: 1120,
      height: 760
    })
  })
})

describe('windowIconSource', () => {
  const bunExe = String.raw`C:\App\bin\bun.exe`
  const launcherExe = String.raw`C:\App\bin\launcher.exe`

  it('uses launcher.exe next to bun.exe when it exists', () => {
    expect(windowIconSource(bunExe, (path) => path === launcherExe)).toBe(launcherExe)
  })

  it('falls back to the running executable when there is no launcher.exe', () => {
    expect(windowIconSource(bunExe, () => false)).toBe(bunExe)
  })
})
