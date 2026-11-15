/**
 * Minimal declarations for `electrobun/bun` (only what this app uses).
 *
 * Electrobun ships its API as TypeScript source. Type-checking that source with
 * this project's strict settings fails inside the library, so tsconfig.node.json
 * maps the import here. Bun's bundler still uses the real package.
 */
import type { Rpc, RpcConfig, RpcSchema } from './electrobun-rpc'

export interface Rectangle {
  x: number
  y: number
  width: number
  height: number
}

export type BunRpc<S extends RpcSchema> = Rpc<S['webview']>

export class BrowserView {
  static defineRPC<S extends RpcSchema>(config: RpcConfig<S['bun']>): BunRpc<S>
}

export interface WindowOptions<R> {
  title: string
  url: string
  frame: Rectangle
  rpc?: R
}

export class BrowserWindow<R = unknown> {
  constructor(options: WindowOptions<R>)
  readonly webview: {
    readonly rpc: R | undefined
    on(
      name: 'dom-ready' | 'will-navigate' | 'did-navigate',
      handler: (event: unknown) => void
    ): void
  }
}

export const Screen: {
  getPrimaryDisplay(): { bounds: Rectangle; workArea: Rectangle; scaleFactor: number }
}

export const Updater: {
  localInfo: {
    /** "dev" while running with `electrobun dev`; the build env otherwise. */
    channel(): Promise<string>
  }
}

export const Utils: {
  quit(): void
  openExternal(url: string): boolean
}

declare const Electrobun: {
  events: {
    on(name: 'before-quit', handler: (event: { response: { allow: boolean } }) => void): void
  }
}
export default Electrobun
