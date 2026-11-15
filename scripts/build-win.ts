/**
 * `pnpm build:win`, after typecheck + `vite build`: runs `electrobun build` and
 * works around two problems of Electrobun 1.18.1 on Windows.
 *
 * 1. It zips the installer with Windows PowerShell's `Compress-Archive`, which
 *    fails to load when the build is started from PowerShell 7 (the inherited
 *    PSModulePath points Windows PowerShell 5.1 at PowerShell 7's modules). The
 *    variable is dropped for the build; Windows PowerShell rebuilds its default.
 * 2. It cannot embed the icon into Setup.exe (its CLI binary is missing `rcedit`).
 *    It is done here, and the installer zip is created again with Setup.exe updated.
 */
import { spawnSync, type SpawnSyncOptions } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { rceditWithRetries } from './rcedit-retry.ts'

const ROOT = resolve(import.meta.dirname, '..')
const BUILD_DIR = join(ROOT, 'build', 'stable-win-x64')
const ARTIFACTS_DIR = join(ROOT, 'artifacts')
const ICON_PATH = join(ROOT, 'build', 'icon.ico')
const PRODUCT_NAME = 'DriverID Database Generator'
/** Windows' own bsdtar, which can write zip files (Git's GNU tar cannot). */
const WINDOWS_TAR = join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'tar.exe')

/** Runs a program and stops the build if it fails. */
function run(command: string, args: string[], options: SpawnSyncOptions = {}): void {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options })
  if (result.status !== 0) process.exit(result.status ?? 1)
}

const env = Object.fromEntries(
  Object.entries(process.env).filter(([key]) => key.toLowerCase() !== 'psmodulepath')
)
// Through the shell so Windows finds pnpm (a .cmd shim).
run('pnpm exec electrobun build --env=stable', [], { cwd: ROOT, env, shell: true })

const setupFiles = readdirSync(BUILD_DIR).filter(
  (name) =>
    name.endsWith('-Setup.exe') ||
    name.endsWith('-Setup.tar.zst') ||
    name.endsWith('-Setup.metadata.json')
)
const setupExe = setupFiles.find((name) => name.endsWith('.exe'))
if (!setupExe) throw new Error(`No se encontró el Setup.exe en ${BUILD_DIR}`)

const { version } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
await rceditWithRetries(join(BUILD_DIR, setupExe), {
  icon: ICON_PATH,
  'file-version': version,
  'product-version': version,
  'version-string': { ProductName: PRODUCT_NAME, FileDescription: `Instalador de ${PRODUCT_NAME}` }
})
console.log(`Icono incrustado en ${setupExe}`)

const zipName = readdirSync(ARTIFACTS_DIR).find((name) => name.endsWith('-Setup.zip'))
if (!zipName) throw new Error(`No se encontró el zip del instalador en ${ARTIFACTS_DIR}`)
const zipPath = join(ARTIFACTS_DIR, zipName)
if (existsSync(zipPath)) rmSync(zipPath)
run(WINDOWS_TAR, ['-a', '-c', '-f', zipPath, '-C', BUILD_DIR, ...setupFiles])
console.log(`Instalador listo: ${zipPath}`)
