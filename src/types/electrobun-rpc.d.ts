/**
 * Typed shape of Electrobun's RPC, shared by the Bun and webview declarations.
 * See electrobun-bun.d.ts for why these hand-written declarations exist.
 */
export interface RpcSide {
  requests: Record<string, { params: unknown; response: unknown }>
  messages: Record<string, unknown>
}

export interface RpcSchema {
  bun: RpcSide
  webview: RpcSide
}

export type RequestHandlers<R extends RpcSide['requests']> = {
  [K in keyof R]: (params: R[K]['params']) => R[K]['response'] | Promise<R[K]['response']>
}

export type MessageHandlers<M extends RpcSide['messages']> = {
  [K in keyof M]: (payload: M[K]) => void
}

export type RequestCallers<R extends RpcSide['requests']> = {
  [K in keyof R]: (params: R[K]['params']) => Promise<R[K]['response']>
}

export type MessageSenders<M extends RpcSide['messages']> = {
  [K in keyof M]: (payload: M[K]) => void
}

/** Options of `defineRPC` for the side that handles `Local` and talks to `Remote`. */
export interface RpcConfig<Local extends RpcSide> {
  /** Milliseconds before a request fails; `Infinity` disables the timeout. */
  maxRequestTime?: number
  handlers: {
    requests?: Partial<RequestHandlers<Local['requests']>>
    messages?: Partial<MessageHandlers<Local['messages']>>
  }
}

/** An RPC endpoint: calls the remote side's requests and sends it messages. */
export interface Rpc<Remote extends RpcSide> {
  request: RequestCallers<Remote['requests']>
  send: MessageSenders<Remote['messages']>
}
