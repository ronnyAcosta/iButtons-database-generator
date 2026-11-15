/**
 * Electrobun `postBuild` hook: puts the app icon and name into the Windows
 * executables (launcher.exe and bun.exe, which is the process that owns the
 * window and shows up in the taskbar and Task Manager).
 *
 * Electrobun 1.18.1 tries to do this itself but fails because its CLI binary
 * is missing `rcedit`, so it is done here with the `rcedit` package.
 */
import { existsSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { rceditWithRetries } from './rcedit-retry.ts'

const ICON_PATH = resolve(import.meta.dirname, '../build/icon.ico')
const EXECUTABLES = ['launcher.exe', 'bun.exe']
const PRODUCT_NAME = 'DriverID Database Generator'

const buildDir = process.env['ELECTROBUN_BUILD_DIR']
const version = process.env['ELECTROBUN_APP_VERSION'] ?? '0.0.0'

if (process.env['ELECTROBUN_OS'] === 'win') {
  if (!buildDir) throw new Error('ELECTROBUN_BUILD_DIR no está definido.')

  const binDirs = readdirSync(buildDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(buildDir, entry.name, 'bin'))
    .filter((dir) => existsSync(dir))

  for (const binDir of binDirs) {
    for (const name of EXECUTABLES) {
      const exePath = join(binDir, name)
      if (!existsSync(exePath)) continue
      await rceditWithRetries(exePath, {
        icon: ICON_PATH,
        'file-version': version,
        'product-version': version,
        'version-string': { ProductName: PRODUCT_NAME, FileDescription: PRODUCT_NAME }
      })
      console.log(`Icono incrustado en ${exePath}`)
    }
  }
}
