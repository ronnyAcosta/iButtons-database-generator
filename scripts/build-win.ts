/**
 * `pnpm build:win`, after typecheck + `vite build`: runs `electrobun build` and
 * packs the resulting app into a conventional installer with Inno Setup 6
 * (installer/driverid.iss).
 *
 * Electrobun's own Setup.exe is a console program and does not register the
 * app in "Installed apps", so it is not shipped. Only its `.tar.zst` (the
 * finished app: bin/, lib/, Resources/) is used: it is extracted into
 * build/installer-staging/ and compiled with ISCC.exe.
 *
 * Electrobun 1.18.1 zips its installer with Windows PowerShell's
 * `Compress-Archive`, which fails to load when the build is started from
 * PowerShell 7 (the inherited PSModulePath points Windows PowerShell 5.1 at
 * PowerShell 7's modules). The variable is dropped for the build.
 */
import { spawnSync, type SpawnSyncOptions } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const BUILD_DIR = join(ROOT, 'build', 'stable-win-x64')
const STAGING_DIR = join(ROOT, 'build', 'installer-staging')
const ARTIFACTS_DIR = join(ROOT, 'artifacts')
const ISS_PATH = join(ROOT, 'installer', 'driverid.iss')
/** Folder inside Electrobun's tarball that holds the app. */
const APP_FOLDER = 'DriverIDDatabaseGenerator'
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

const env = Object.fromEntries(
  Object.entries(process.env).filter(([key]) => key.toLowerCase() !== 'psmodulepath')
)
// Through the shell so Windows finds pnpm (a .cmd shim).
run('pnpm exec electrobun build --env=stable', [], { cwd: ROOT, env, shell: true })

const tarball = readdirSync(BUILD_DIR).find((name) => name.endsWith('-Setup.tar.zst'))
if (!tarball) throw new Error(`No se encontró el .tar.zst de la app en ${BUILD_DIR}`)

rmSync(STAGING_DIR, { recursive: true, force: true })
mkdirSync(STAGING_DIR, { recursive: true })
run(WINDOWS_TAR, ['-x', '-f', join(BUILD_DIR, tarball), '-C', STAGING_DIR])
const appDir = join(STAGING_DIR, APP_FOLDER)
if (!existsSync(join(appDir, 'bin', 'launcher.exe'))) {
  throw new Error(`El .tar.zst no trae ${APP_FOLDER}/bin/launcher.exe`)
}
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
  ISS_PATH
])
console.log(
  `Instalador listo: ${join(ARTIFACTS_DIR, `DriverID-Database-Generator-Setup-${version}.exe`)}`
)
