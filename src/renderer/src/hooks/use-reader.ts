import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { CLOSED_PORT_STATUS, type PortStatus, type ReaderPort } from '@shared/ipc'

export interface ReaderState {
  ports: ReaderPort[]
  status: PortStatus
  /** Puerto elegido en el selector (o el único lector detectado). */
  selectedPath: string
  isBusy: boolean
  selectPort(path: string): void
  connect(): Promise<void>
  disconnect(): Promise<void>
}

/**
 * Estado del lector visto desde el renderer. Todo llega por `window.api`:
 * las peticiones con `invoke` y los cambios como eventos que empuja main.
 */
export function useReader(onKeyRead: (id: string) => void): ReaderState {
  const [ports, setPorts] = useState<ReaderPort[]>([])
  const [status, setStatus] = useState<PortStatus>(CLOSED_PORT_STATUS)
  const [chosenPath, setChosenPath] = useState('')
  const [isBusy, setIsBusy] = useState(false)

  // La suscripción se hace una sola vez; el ref le da siempre el callback actual.
  const onKeyReadRef = useRef(onKeyRead)
  useEffect(() => {
    onKeyReadRef.current = onKeyRead
  }, [onKeyRead])

  useEffect(() => {
    let isActive = true

    void window.api.listPorts().then((result) => {
      if (!isActive) return
      if (result.ok) setPorts(result.data)
      else toast.error('No se pudieron listar los puertos', { description: result.error })
    })

    const unsubscribers = [
      window.api.onPortsChanged(setPorts),
      window.api.onPortStatus((next) => {
        setStatus(next)
        if (next.error) toast.error('Lector desconectado', { description: next.error })
      }),
      window.api.onKeyRead((id) => onKeyReadRef.current(id))
    ]

    return () => {
      isActive = false
      unsubscribers.forEach((unsubscribe) => unsubscribe())
    }
  }, [])

  // Si el puerto elegido desaparece, se cae al primer lector real que haya.
  const selectedPath = ports.some((port) => port.path === chosenPath)
    ? chosenPath
    : (ports.find((port) => !port.isSimulator)?.path ?? '')

  const connect = useCallback(async () => {
    if (!selectedPath) return
    setIsBusy(true)
    const result = await window.api.openPort(selectedPath)
    setIsBusy(false)
    if (result.ok) setStatus(result.data)
    else toast.error('No se pudo abrir el puerto', { description: result.error })
  }, [selectedPath])

  const disconnect = useCallback(async () => {
    setIsBusy(true)
    const result = await window.api.closePort()
    setIsBusy(false)
    if (result.ok) setStatus(result.data)
    else toast.error('No se pudo cerrar el puerto', { description: result.error })
  }, [])

  return {
    ports,
    status,
    selectedPath,
    isBusy,
    selectPort: setChosenPath,
    connect,
    disconnect
  }
}
