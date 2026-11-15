import { resolve } from 'path'
import type { BunPlugin } from 'bun'
import type { ElectrobunConfig } from 'electrobun'
import packageJson from './package.json'

/** Resolves `@shared/x` to src/shared/x.ts when Bun bundles the Bun process. */
const sharedAlias: BunPlugin = {
  name: 'shared-alias',
  setup(build) {
    build.onResolve({ filter: /^@shared\// }, (args) => ({
      path: resolve(import.meta.dir, 'src/shared', `${args.path.slice('@shared/'.length)}.ts`)
    }))
  }
}

export default {
  app: {
    name: 'DriverID Database Generator',
    identifier: 'com.driverid.database-generator',
    version: packageJson.version,
    description: packageJson.description
  },
  build: {
    // Bun process, bundled by Bun.
    bun: { entrypoint: 'src/bun/index.ts', plugins: [sharedAlias] },
    // The webview page is built by Vite (`vite build` → out/renderer) and copied in.
    copy: {
      'out/renderer/index.html': 'views/mainview/index.html',
      'out/renderer/assets': 'views/mainview/assets'
    },
    // In `dev --watch` the page reloads through Vite's HMR, not by rebuilding the app.
    watchIgnore: ['out/**', 'src/renderer/**'],
    win: {
      // WebView2 (already part of Windows 11) instead of bundling Chromium.
      bundleCEF: false,
      icon: 'build/icon.ico'
    }
  },
  scripts: {
    postBuild: './scripts/embed-icon.ts'
  }
} satisfies ElectrobunConfig
