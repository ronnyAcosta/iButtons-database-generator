/**
 * Environment for child processes that run Windows PowerShell 5.1
 * (powershell.exe), directly or through a tool such as Electrobun's CLI.
 *
 * When the build is started from PowerShell 7, the inherited PSModulePath points
 * Windows PowerShell at PowerShell 7's modules and built-in cmdlets such as
 * Compress-Archive or Get-AuthenticodeSignature fail to load. Without the
 * variable, Windows PowerShell rebuilds its default.
 */
export function windowsPowerShellEnv(): NodeJS.ProcessEnv {
  return Object.fromEntries(
    Object.entries(process.env).filter(([key]) => key.toLowerCase() !== 'psmodulepath')
  )
}
