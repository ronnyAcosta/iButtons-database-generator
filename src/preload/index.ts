/**
 * PRELOAD: corre antes que la página, con acceso a `ipcRenderer`. Su trabajo
 * es exponerle al renderer una API pequeña (`window.api`) en vez del
 * `ipcRenderer` completo, que le permitiría invocar cualquier canal.
 */
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { IPC, type ReaderApi, type Unsubscribe } from '@shared/ipc'

/** Suscribe a un evento que empuja main y devuelve cómo desuscribirse. */
function subscribe<T>(channel: string, callback: (payload: T) => void): Unsubscribe {
  const listener = (_event: IpcRendererEvent, payload: T): void => callback(payload)
  ipcRenderer.on(channel, listener)
  return () => {
    ipcRenderer.removeListener(channel, listener)
  }
}

const api: ReaderApi = {
  listPorts: () => ipcRenderer.invoke(IPC.listPorts),
  openPort: (path) => ipcRenderer.invoke(IPC.openPort, path),
  closePort: () => ipcRenderer.invoke(IPC.closePort),
  sendAck: (isNewKey) => ipcRenderer.invoke(IPC.sendAck, isNewKey),
  saveFile: (request) => ipcRenderer.invoke(IPC.saveFile, request),
  onPortsChanged: (callback) => subscribe(IPC.portsChanged, callback),
  onPortStatus: (callback) => subscribe(IPC.portStatus, callback),
  onKeyRead: (callback) => subscribe(IPC.keyRead, callback)
}

contextBridge.exposeInMainWorld('api', api)
