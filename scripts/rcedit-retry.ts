import { rcedit } from 'rcedit'

/** Freshly copied executables can be locked for a moment (for example by the antivirus scan). */
const ATTEMPTS = 5
const RETRY_DELAY_MS = 1500

export type RceditOptions = Parameters<typeof rcedit>[1]

/** `rcedit`, retried with a growing pause if Windows does not let it write the file yet. */
export async function rceditWithRetries(exePath: string, options: RceditOptions): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await rcedit(exePath, options)
      return
    } catch (error) {
      if (attempt >= ATTEMPTS) throw error
      console.warn(`rcedit falló con ${exePath} (intento ${attempt}); se reintenta…`)
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS * attempt))
    }
  }
}
