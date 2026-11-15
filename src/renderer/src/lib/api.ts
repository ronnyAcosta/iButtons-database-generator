/**
 * Builds `window.api` on top of Electrobun's RPC. It plays the role the preload
 * script had in Electron: the rest of the UI only knows the small `ReaderApi`
 * interface, never the RPC itself.
 */
import { Electroview } from 'electrobun/view'
import { bytesToBase64 } from '@shared/base64'
import type { DriverIdRpcSchema, PortStatus, ReaderApi, ReaderPort, Unsubscribe } from '@shared/ipc'

type Listener<T> = (payload: T) => void

/** Listeners per event. The RPC accepts one handler per message, so it fans out from here. */
const listeners = {
  portsChanged: new Set<Listener<ReaderPort[]>>(),
  portStatus: new Set<Listener<PortStatus>>(),
  keyRead: new Set<Listener<string>>()
}

function subscribe<T>(set: Set<Listener<T>>, callback: Listener<T>): Unsubscribe {
  set.add(callback)
  return () => {
    set.delete(callback)
  }
}

function emit<T>(set: Set<Listener<T>>, payload: T): void {
  set.forEach((listener) => listener(payload))
}

export function createReaderApi(): ReaderApi {
  const rpc = Electroview.defineRPC<DriverIdRpcSchema>({
    // "Save as" waits for the user, so requests must not time out.
    maxRequestTime: Infinity,
    handlers: {
      requests: {},
      messages: {
        portsChanged: (ports) => emit(listeners.portsChanged, ports),
        portStatus: (status) => emit(listeners.portStatus, status),
        keyRead: (id) => emit(listeners.keyRead, id)
      }
    }
  })
  new Electroview({ rpc })

  return {
    listPorts: () => rpc.request.listPorts({}),
    openPort: (path) => rpc.request.openPort({ path }),
    closePort: () => rpc.request.closePort({}),
    sendAck: (isNewKey) => rpc.request.sendAck({ isNewKey }),
    saveFile: ({ defaultName, filters, bytes }) =>
      rpc.request.saveFile({ defaultName, filters, bytesBase64: bytesToBase64(bytes) }),
    setTheme: (preference) => rpc.request.setTheme({ preference }),
    onPortsChanged: (callback) => subscribe(listeners.portsChanged, callback),
    onPortStatus: (callback) => subscribe(listeners.portStatus, callback),
    onKeyRead: (callback) => subscribe(listeners.keyRead, callback)
  }
}
