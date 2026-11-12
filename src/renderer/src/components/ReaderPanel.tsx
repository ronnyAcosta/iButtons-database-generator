import { Plug, Unplug } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@renderer/components/ui/select'
import type { ReaderState } from '@renderer/hooks/use-reader'
import { cn } from '@renderer/lib/utils'
import { Panel } from './Panel'

interface ReaderPanelProps {
  reader: ReaderState
}

export function ReaderPanel({ reader }: ReaderPanelProps): React.JSX.Element {
  const { ports, status, selectedPath, isBusy } = reader
  const hasPorts = ports.length > 0

  return (
    <Panel step="01" title="Lector">
      <div className="mb-3 flex items-center gap-2.5" role="status" aria-live="polite">
        <span
          aria-hidden
          className={cn(
            'size-2.5 rounded-full',
            status.isOpen
              ? 'animate-led-pulse bg-success shadow-[0_0_0_3px_var(--success-soft)]'
              : 'bg-input'
          )}
        />
        <span className="text-sm">
          {status.isOpen ? (
            <>
              Conectado a <span className="font-mono">{status.path}</span>
            </>
          ) : (
            <span className="text-muted-foreground">Desconectado</span>
          )}
        </span>
      </div>

      {hasPorts ? (
        <div className="flex gap-2">
          <Select
            value={selectedPath}
            onValueChange={reader.selectPort}
            disabled={status.isOpen || isBusy}
          >
            <SelectTrigger className="min-w-0 flex-1" aria-label="Puerto del lector">
              <SelectValue placeholder="Elige un puerto" />
            </SelectTrigger>
            <SelectContent>
              {ports.map((port) => (
                <SelectItem key={port.path} value={port.path}>
                  {port.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {status.isOpen ? (
            <Button variant="outline" onClick={reader.disconnect} disabled={isBusy}>
              <Unplug /> Desconectar
            </Button>
          ) : (
            <Button onClick={reader.connect} disabled={isBusy || !selectedPath}>
              <Plug /> Conectar
            </Button>
          )}
        </div>
      ) : (
        <p className="rounded-md border border-dashed border-input px-3 py-2.5 text-sm text-muted-foreground">
          No se detecta ningún lector. Conéctalo por USB y aparecerá aquí solo.
        </p>
      )}

      {status.isOpen && (
        <p className="mt-3 text-sm text-muted-foreground">
          Apoya una llave en el lector para agregarla a la lista.
        </p>
      )}
    </Panel>
  )
}
