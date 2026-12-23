/**
 * Builds the third-party license notices shipped with the app. The licenses of
 * the libraries it uses (MIT, BSD, Apache, LGPL…) require their text to go along
 * with every copy, installer and portable zip included.
 *
 * Three sources:
 *   - installer/licenses/: texts of the binaries and copied code that are not npm
 *     packages with a license file. Review them when Electrobun is updated.
 *   - The file Vite writes with the packages bundled into the page.
 *   - node_modules: packages that Vite cannot see, because ExcelJS arrives already
 *     bundled and Electrobun's Bun process is bundled by Bun. The whole dependency
 *     tree of ExcelJS is listed, which can include packages its browser build omits.
 */
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, join } from 'node:path'

interface PackageManifest {
  name: string
  version: string
  license?: string
  author?: string | { name?: string }
  dependencies?: Record<string, string>
}

interface Notice {
  title: string
  text: string
}

const LICENSE_FILE = /^(licen[cs]e|copying|notice)/i
const SEPARATOR = '='.repeat(78)

const NATIVE_NOTICES: { title: string; file: string }[] = [
  {
    title: 'Electrobun (launcher.exe, libNativeWrapper.dll, libasar.dll)',
    file: 'electrobun.txt'
  },
  { title: 'zig-bsdiff (bspatch.exe)', file: 'zig-bsdiff.txt' },
  { title: 'zig-zstd (zig-zstd.exe)', file: 'zig-zstd.txt' },
  { title: 'Zstandard', file: 'zstd.txt' },
  { title: 'Microsoft WebView2 Loader (WebView2Loader.dll)', file: 'webview2-loader.txt' },
  { title: 'shadcn/ui', file: 'shadcn-ui.txt' },
  {
    title: 'Bun (bun.exe). Source code: https://github.com/oven-sh/bun/tree/bun-v1.3.13',
    file: 'bun.txt'
  },
  {
    title: 'GNU LGPL 2.1, for JavaScriptCore/WebKit and TinyCC, linked into Bun',
    file: 'lgpl-2.1.txt'
  }
]

function readManifest(packageDir: string): PackageManifest {
  return JSON.parse(readFileSync(join(packageDir, 'package.json'), 'utf8')) as PackageManifest
}

/** Folder of an installed package, looked up from `fromDir` as Node does. */
function findPackage(name: string, fromDir: string): string | null {
  const candidate = join(fromDir, 'node_modules', name)
  if (existsSync(join(candidate, 'package.json'))) return realpathSync(candidate)
  const parent = dirname(fromDir)
  return parent === fromDir ? null : findPackage(name, parent)
}

function requirePackage(name: string, fromDir: string): string {
  const found = findPackage(name, fromDir)
  if (!found) throw new Error(`No se encontró el paquete ${name} para sus avisos de licencia`)
  return found
}

function packageNotice(packageDir: string): Notice {
  const { name, version, license, author } = readManifest(packageDir)
  const texts = readdirSync(packageDir)
    .filter((file) => LICENSE_FILE.test(file))
    .map((file) => readFileSync(join(packageDir, file), 'utf8').trim())
  const authorName = typeof author === 'string' ? author : author?.name
  // A few old packages only declare the license in package.json.
  const declared = `License: ${license ?? 'not declared'}. Author: ${authorName ?? 'not declared'}.`
  return { title: `${name} ${version}`, text: texts.length > 0 ? texts.join('\n\n') : declared }
}

/** The package folders of a dependency tree, without repeats. */
function dependencyTree(root: string): string[] {
  const pending = [root]
  const visited = new Set<string>()
  for (let dir = pending.pop(); dir !== undefined; dir = pending.pop()) {
    if (visited.has(dir)) continue
    visited.add(dir)
    const from = dir
    pending.push(
      ...Object.keys(readManifest(dir).dependencies ?? {}).map((name) => requirePackage(name, from))
    )
  }
  return [...visited]
}

function formatNotice({ title, text }: Notice): string {
  return `${SEPARATOR}\n${title}\n${SEPARATOR}\n\n${text.trim()}\n`
}

export function buildThirdPartyNotices(root: string): string {
  const native = NATIVE_NOTICES.map(({ title, file }) => ({
    title,
    text: readFileSync(join(root, 'installer', 'licenses', file), 'utf8')
  }))

  const electrobunDir = requirePackage('electrobun', root)
  const packages = [
    requirePackage('tailwindcss', root),
    requirePackage('three', electrobunDir),
    requirePackage('@babylonjs/core', electrobunDir),
    ...dependencyTree(requirePackage('exceljs', root))
  ]
    .map(packageNotice)
    .sort((a, b) => a.title.localeCompare(b.title))

  const page = {
    title: 'Libraries bundled into the interface (React, Radix UI, TanStack Table, zod…)',
    text: readFileSync(join(root, 'out', 'renderer', '.vite', 'license.md'), 'utf8')
  }

  return [
    'DriverID Database Generator: avisos de licencias de terceros\n\n' +
      'La app incluye los componentes de esta lista. Cada uno conserva su licencia.\n',
    ...[...native, page, ...packages].map(formatNotice)
  ].join('\n')
}
