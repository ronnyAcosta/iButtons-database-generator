import { resolve } from 'path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/** Builds the webview page. Electrobun copies `out/renderer` into the app (electrobun.config.ts). */
export default defineConfig({
  root: 'src/renderer',
  // Relative asset paths: the page is loaded from views://, not from a web server root.
  base: './',
  resolve: {
    alias: {
      '@shared': resolve('src/shared'),
      '@renderer': resolve('src/renderer/src')
    }
  },
  plugins: [react(), tailwindcss()],
  build: {
    outDir: resolve('out/renderer'),
    emptyOutDir: true,
    // .vite/license.md, used by scripts/third-party-notices.ts.
    license: true
  },
  server: {
    // Must match DEV_SERVER_URL in src/bun/index.ts.
    port: 5173,
    strictPort: true
  }
})
