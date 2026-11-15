import type { BunPlugin } from 'bun'

/** Minimal declarations for `electrobun` (only the config type used by electrobun.config.ts). */
export interface ElectrobunConfig {
  app: { name: string; identifier: string; version: string; description?: string }
  build?: {
    bun?: { entrypoint?: string; plugins?: BunPlugin[] }
    copy?: Record<string, string>
    watchIgnore?: string[]
    win?: { bundleCEF?: boolean; icon?: string }
  }
  scripts?: { preBuild?: string; postBuild?: string; postWrap?: string; postPackage?: string }
}
