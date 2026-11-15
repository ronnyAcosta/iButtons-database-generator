import type { ReaderApi } from '@shared/ipc'

declare global {
  interface Window {
    /** Bridge to the Bun process, created in main.tsx (see lib/api.ts). */
    api: ReaderApi
  }
}
