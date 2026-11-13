/**
 * PRELOAD: runs before the page, with access to `ipcRenderer`. Its job is to
 * expose a small API (`window.api`) to the renderer instead of the full
 * `ipcRenderer`, which would let it invoke any channel.
 */
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { IPC, type ReaderApi, type Unsubscribe } from '@shared/ipc'

/** Subscribes to an event pushed by main and returns how to unsubscribe. */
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
  setTheme: (preference) => ipcRenderer.invoke(IPC.setTheme, preference),
  onPortsChanged: (callback) => subscribe(IPC.portsChanged, callback),
  onPortStatus: (callback) => subscribe(IPC.portStatus, callback),
  onKeyRead: (callback) => subscribe(IPC.keyRead, callback)
}

contextBridge.exposeInMainWorld('api', api)
