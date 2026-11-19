/**
 * Microsoft's WebView2 Evergreen bootstrapper (~2 MB), bundled in the installer
 * so it can install the WebView2 Runtime on PCs that lack it. It downloads the
 * runtime itself and does not need admin rights when run from a per-user setup.
 *
 * Downloaded once and cached in build/webview2/. Every build checks that it is
 * signed by Microsoft before it goes into the installer.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { windowsPowerShellEnv } from './windows-env.ts'

/** Official Evergreen bootstrapper link from Microsoft's WebView2 docs. */
const BOOTSTRAPPER_URL = 'https://go.microsoft.com/fwlink/p/?LinkId=2124703'
const FILE_NAME = 'MicrosoftEdgeWebview2Setup.exe'

/** Fails unless the file has a valid Authenticode signature from Microsoft. */
function assertSignedByMicrosoft(path: string): void {
  const script =
    `$s = Get-AuthenticodeSignature -LiteralPath '${path.replace(/'/g, "''")}'; ` +
    `"$($s.Status)|$($s.SignerCertificate.Subject)"`
  const result = spawnSync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-Command', script],
    {
      encoding: 'utf8',
      env: windowsPowerShellEnv()
    }
  )
  if (result.error) throw result.error
  const [status = '', subject = ''] = result.stdout.trim().split('|')
  if (!status) {
    throw new Error(`No se pudo comprobar la firma de ${path}:\n${result.stderr}`)
  }
  if (status !== 'Valid' || !subject.includes('O=Microsoft Corporation')) {
    rmSync(path, { force: true })
    throw new Error(
      `El bootstrapper de WebView2 no tiene una firma válida de Microsoft ` +
        `(estado: ${status}, firmante: ${subject || 'ninguno'}). Se borró la descarga.`
    )
  }
}

/** Returns the path to the cached bootstrapper, downloading it if needed. */
export async function getWebView2Bootstrapper(cacheDir: string): Promise<string> {
  const path = join(cacheDir, FILE_NAME)
  if (!existsSync(path)) {
    console.log('Descargando el bootstrapper de WebView2…')
    const response = await fetch(BOOTSTRAPPER_URL)
    if (!response.ok) {
      throw new Error(`No se pudo descargar el bootstrapper de WebView2 (HTTP ${response.status}).`)
    }
    mkdirSync(cacheDir, { recursive: true })
    writeFileSync(path, new Uint8Array(await response.arrayBuffer()))
  }
  assertSignedByMicrosoft(path)
  return path
}
