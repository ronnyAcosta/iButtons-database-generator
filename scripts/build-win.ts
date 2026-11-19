/**
 * `pnpm build:win`, after typecheck + `vite build`: runs `electrobun build` and
 * produces the two files of a release in artifacts/:
 *   - DriverID-Database-Generator-Setup-<version>.exe, a conventional installer
 *     built with Inno Setup 6 (installer/driverid.iss) that also installs the
 *     WebView2 Runtime when it is missing.
 *   - DriverID-Database-Generator-Portable-<version>.zip, the same app folder
 *     plus LEEME.txt, to run without installing.
 *
 * Electrobun's own Setup.exe is a console program and does not register the
 * app in "Installed apps", so it is not shipped. Only its `.tar.zst` (the
 * finished app: bin/, lib/, Resources/) is used: it is extracted into
 * build/installer-staging/ and used by both outputs.
 *
 * Electrobun 1.18.1 zips its installer with Windows PowerShell's
 * `Compress-Archive`, so it runs with windowsPowerShellEnv() (see windows-env.ts).
 */
import { spawnSync, type SpawnSyncOptions } from 'node:child_process'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync
} from 'node:fs'
import { join, resolve } from 'node:path'
import { getWebView2Bootstrapper } from './webview2-bootstrapper.ts'
import { windowsPowerShellEnv } from './windows-env.ts'

const ROOT = resolve(import.meta.dirname, '..')
const BUILD_DIR = join(ROOT, 'build', 'stable-win-x64')
const STAGING_DIR = join(ROOT, 'build', 'installer-staging')
const WEBVIEW2_CACHE_DIR = join(ROOT, 'build', 'webview2')
const ARTIFACTS_DIR = join(ROOT, 'artifacts')
const ISS_PATH = join(ROOT, 'installer', 'driverid.iss')
const PORTABLE_README = join(ROOT, 'installer', 'LEEME-portable.txt')
/** Folder inside Electrobun's tarball that holds the app. */
const TARBALL_APP_FOLDER = 'DriverIDDatabaseGenerator'
/** The same folder renamed: it is the top folder of the portable zip. */
const APP_FOLDER = 'DriverID Database Generator'
/** Windows' own bsdtar, which reads .tar.zst (Git's GNU tar cannot). */
const WINDOWS_TAR = join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'tar.exe')

/** Runs a program and stops the build if it fails. */
function run(command: string, args: string[], options: SpawnSyncOptions = {}): void {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}

/** ISCC.exe from ISCC_PATH, a per-user or machine-wide Inno Setup 6 install. */
function findIscc(): string {
  const candidates = [
    process.env['ISCC_PATH'],
    join(process.env['LOCALAPPDATA'] ?? '', 'Programs', 'Inno Setup 6', 'ISCC.exe'),
    join(process.env['ProgramFiles(x86)'] ?? '', 'Inno Setup 6', 'ISCC.exe'),
    join(process.env['ProgramFiles'] ?? '', 'Inno Setup 6', 'ISCC.exe')
  ]
  const found = candidates.find((path) => path && existsSync(path))
  if (!found) {
    throw new Error(
      'No se encontró ISCC.exe. Instalar Inno Setup 6 con ' +
        '`winget install JRSoftware.InnoSetup -e --source winget` o definir ISCC_PATH.'
    )
  }
  return found
}

const iscc = findIscc()
// Before the long Electrobun build, so a download or signature problem fails fast.
const webView2Bootstrapper = await getWebView2Bootstrapper(WEBVIEW2_CACHE_DIR)

// Through the shell so Windows finds pnpm (a .cmd shim).
run('pnpm exec electrobun build --env=stable', [], {
  cwd: ROOT,
  env: windowsPowerShellEnv(),
  shell: true
})

const tarball = readdirSync(BUILD_DIR).find((name) => name.endsWith('-Setup.tar.zst'))
if (!tarball) throw new Error(`No se encontró el .tar.zst de la app en ${BUILD_DIR}`)

rmSync(STAGING_DIR, { recursive: true, force: true })
mkdirSync(STAGING_DIR, { recursive: true })
run(WINDOWS_TAR, ['-x', '-f', join(BUILD_DIR, tarball), '-C', STAGING_DIR])
if (!existsSync(join(STAGING_DIR, TARBALL_APP_FOLDER, 'bin', 'launcher.exe'))) {
  throw new Error(`El .tar.zst no trae ${TARBALL_APP_FOLDER}/bin/launcher.exe`)
}
const appDir = join(STAGING_DIR, APP_FOLDER)
renameSync(join(STAGING_DIR, TARBALL_APP_FOLDER), appDir)
console.log(`App descomprimida en ${appDir}`)

// Electrobun's console installer, replaced by the Inno Setup one.
for (const name of readdirSync(ARTIFACTS_DIR)) {
  if (name.endsWith('-Setup.zip')) rmSync(join(ARTIFACTS_DIR, name))
}

const { version } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
run(iscc, [
  '/Qp',
  `/DAppVersion=${version}`,
  `/DStagingDir=${appDir}`,
  `/DOutputDir=${ARTIFACTS_DIR}`,
  `/DWebView2Bootstrapper=${webView2Bootstrapper}`,
  ISS_PATH
])
console.log(
  `Instalador listo: ${join(ARTIFACTS_DIR, `DriverID-Database-Generator-Setup-${version}.exe`)}`
)

// Portable zip: the app folder plus LEEME.txt. The README is added only now,
// after ISCC has packed the folder, so the installed app does not get it.
copyFileSync(PORTABLE_README, join(appDir, 'LEEME.txt'))
const portableZip = join(ARTIFACTS_DIR, `DriverID-Database-Generator-Portable-${version}.zip`)
rmSync(portableZip, { force: true })
run(WINDOWS_TAR, ['-a', '-c', '-f', portableZip, '-C', STAGING_DIR, APP_FOLDER])
console.log(`Portable listo: ${portableZip}`)
