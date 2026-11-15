/**
 * Minimal declarations for `electrobun/view` (see electrobun-bun.d.ts for why).
 * tsconfig.web.json maps the import here; Vite bundles the real package.
 */
import type { Rpc, RpcConfig, RpcSchema } from './electrobun-rpc'

export type ViewRpc<S extends RpcSchema> = Rpc<S['bun']>

export class Electroview<R> {
  static defineRPC<S extends RpcSchema>(config: RpcConfig<S['webview']>): ViewRpc<S>
  constructor(options: { rpc: R })
}
