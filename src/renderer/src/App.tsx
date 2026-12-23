import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { toast, Toaster } from 'sonner'
import { ConfirmDialog, type ConfirmRequest } from '@renderer/components/ConfirmDialog'
import { FileActions } from '@renderer/components/FileActions'
import { KeysTable } from '@renderer/components/KeysTable'
import { ManualEntry } from '@renderer/components/ManualEntry'
import { ReaderPanel } from '@renderer/components/ReaderPanel'
import { ThemeToggle } from '@renderer/components/ThemeToggle'
import { TooltipProvider } from '@renderer/components/ui/tooltip'
import { useReader } from '@renderer/hooks/use-reader'
import { useTheme } from '@renderer/hooks/use-theme'
import { buildKeysWorkbook } from '@renderer/lib/excel'
import {
  countKeys,
  defaultDatabaseFileName,
  defaultExcelFileName,
  formatId
} from '@renderer/lib/format'
import { addKeys, keysReducer } from '@renderer/state/keys-reducer'
import { decodeDatabase, encodeDatabase, isDatabaseFileName } from '@shared/database'
import { isVerifiedDs1990a } from '@shared/ibutton'
import type { FileFilter } from '@shared/ipc'
import { isRepeatedRead, type LastRead } from '@shared/reader-parser'

/** How long the same key, still on the reader, is silently ignored. */
const REPEATED_READ_WINDOW_MS = 3000

// No extension: the LMU key lists have none, and a "*.bin" filter would make
// the dialog append ".bin" to the name.
const DATABASE_FILTERS: FileFilter[] = [{ name: 'Todos los archivos', extensions: ['*'] }]
const EXCEL_FILTERS: FileFilter[] = [{ name: 'Libro de Excel', extensions: ['xlsx'] }]

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Error inesperado.'
}

function App(): React.JSX.Element {
  const [keys, dispatch] = useReducer(keysReducer, [])
  const [highlightedId, setHighlightedId] = useState<string | null>(null)
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const theme = useTheme()
  const existingIds = useMemo(() => new Set(keys), [keys])

  // Reads from the reader arrive outside the render cycle: the latest list is
  // checked through a ref so the decision is never made on stale state.
  const keysRef = useRef(keys)
  const lastReadRef = useRef<LastRead | null>(null)
  useEffect(() => {
    keysRef.current = keys
  }, [keys])

  const handleKeyRead = useCallback((id: string) => {
    const now = Date.now()
    const isRepeated = isRepeatedRead(lastReadRef.current, id, now, REPEATED_READ_WINDOW_MS)
    lastReadRef.current = { id, at: now }
    if (isRepeated) return

    const isNewKey = !keysRef.current.includes(id)
    if (isNewKey) {
      keysRef.current = [...keysRef.current, id]
      dispatch({ type: 'add', ids: [id] })
      setHighlightedId(id)
      toast.success('Llave agregada', { description: formatId(id) })
    } else {
      setHighlightedId(id)
      toast.warning('Esa llave ya está en la lista', { description: formatId(id) })
    }

    // The reader turns on the green or the red LED depending on this byte.
    void window.api.sendAck(isNewKey)
  }, [])

  const reader = useReader(handleKeyRead)

  function handleManualAdd(ids: string[]): void {
    const { added, duplicates } = addKeys(keys, ids)
    dispatch({ type: 'add', ids })

    if (added.length > 0) {
      setHighlightedId(added[added.length - 1])
      const unverified = added.filter((id) => !isVerifiedDs1990a(id)).length
      toast.success(`${countKeys(added.length)} agregada${added.length === 1 ? '' : 's'}`, {
        description:
          unverified > 0
            ? `${unverified} no pasa${unverified === 1 ? '' : 'n'} la comprobación de CRC8 / family code. Revísala${unverified === 1 ? '' : 's'}.`
            : undefined
      })
    }
    if (duplicates.length > 0) {
      toast.warning(
        duplicates.length === 1
          ? 'Esa llave ya está en la lista'
          : `${duplicates.length} llaves ya estaban en la lista`,
        { description: duplicates.slice(0, 3).map(formatId).join(' · ') }
      )
    }
  }

  const handleRemoveRequest = useCallback((id: string) => {
    setConfirmRequest({
      title: '¿Quitar esta llave?',
      description: (
        <>
          <span className="font-mono text-foreground">{formatId(id)}</span> saldrá de la lista. El
          archivo del LMU no cambia hasta que generes uno nuevo.
        </>
      ),
      confirmLabel: 'Quitar llave',
      isDestructive: true,
      onConfirm: () => dispatch({ type: 'remove', id })
    })
  }, [])

  const LMU_NOTE = 'El archivo del LMU no cambia hasta que generes uno nuevo.'

  function handleClearRequest(): void {
    setConfirmRequest({
      title: '¿Limpiar la tabla?',
      description: `Se quitarán las ${countKeys(keys.length)} de la lista. ${LMU_NOTE}`,
      confirmLabel: 'Limpiar tabla',
      isDestructive: true,
      onConfirm: () => {
        dispatch({ type: 'clear' })
        setHighlightedId(null)
      }
    })
  }

  function handleRemoveSelectedRequest(ids: string[], onRemoved: () => void): void {
    const shown = ids.slice(0, 3).map(formatId)
    const hiddenCount = ids.length - shown.length
    setConfirmRequest({
      title:
        ids.length === 1
          ? '¿Eliminar la llave seleccionada?'
          : `¿Eliminar ${ids.length} llaves seleccionadas?`,
      description: (
        <>
          <span className="font-mono text-foreground">{shown.join(' · ')}</span>
          {hiddenCount > 0 && ` y ${hiddenCount} más`}. {LMU_NOTE}
        </>
      ),
      confirmLabel: ids.length === 1 ? 'Eliminar llave' : 'Eliminar llaves',
      isDestructive: true,
      onConfirm: () => {
        dispatch({ type: 'removeMany', ids })
        setHighlightedId((current) => (current !== null && ids.includes(current) ? null : current))
        onRemoved()
      }
    })
  }

  async function handleOpenFile(file: File): Promise<void> {
    if (!isDatabaseFileName(file.name)) {
      toast.error('Ese archivo no es un listado de llaves', {
        description: `“${file.name}”: elige un archivo sin extensión o terminado en .bin.`
      })
      return
    }

    let bytes: Uint8Array
    try {
      bytes = new Uint8Array(await file.arrayBuffer())
    } catch (error) {
      toast.error('No se pudo leer el archivo', { description: errorMessage(error) })
      return
    }

    const decoded = decodeDatabase(bytes)
    if (!decoded.ok) {
      toast.error('El archivo no tiene ninguna llave completa', {
        description: `Mide ${bytes.length} bytes; cada llave ocupa 8.`
      })
      return
    }

    const { keys: loaded, duplicates } = addKeys([], decoded.ids)

    const replaceList = (): void => {
      dispatch({ type: 'replaceAll', ids: loaded })
      setHighlightedId(null)
      toast.success(`${countKeys(loaded.length)} cargada${loaded.length === 1 ? '' : 's'}`, {
        description: file.name
      })
      if (duplicates.length > 0) {
        toast.warning(
          `El archivo tenía ${duplicates.length} llave${duplicates.length === 1 ? '' : 's'} repetida${duplicates.length === 1 ? '' : 's'}`,
          { description: 'Se cargó una sola copia de cada una.' }
        )
      }
      if (decoded.source === 'no-crc') {
        toast.warning('El archivo no tenía CRC', {
          description: 'Las llaves se cargaron igual. El CRC se calcula al generar.'
        })
      } else if (decoded.source === 'trimmed') {
        toast.warning(
          `El archivo no tenía un CRC válido. Se descartaron ${decoded.discardedBytes} bytes del final`,
          { description: 'Las llaves completas se cargaron. El CRC se recalcula al generar.' }
        )
      }
    }

    if (keys.length === 0) {
      replaceList()
      return
    }
    setConfirmRequest({
      title: '¿Reemplazar la lista actual?',
      description: `La lista tiene ${countKeys(keys.length)}. Se cambiará por las ${loaded.length} de “${file.name}”.`,
      confirmLabel: 'Reemplazar',
      isDestructive: true,
      onConfirm: replaceList
    })
  }

  async function saveBytes(
    buildBytes: () => Uint8Array | Promise<Uint8Array>,
    defaultName: string,
    filters: FileFilter[],
    successTitle: string
  ): Promise<void> {
    setIsSaving(true)
    try {
      const bytes = await buildBytes()
      const result = await window.api.saveFile({ defaultName, filters, bytes })
      if (!result.ok) {
        toast.error('No se pudo guardar el archivo', { description: result.error })
      } else if (result.data.filePath) {
        toast.success(successTitle, { description: result.data.filePath })
      }
    } catch (error) {
      toast.error('No se pudo generar el archivo', { description: errorMessage(error) })
    } finally {
      setIsSaving(false)
    }
  }

  function handleGenerate(): void {
    const generate = (): Promise<void> =>
      saveBytes(
        () => encodeDatabase(keys),
        defaultDatabaseFileName(),
        DATABASE_FILTERS,
        `Base de datos generada con ${countKeys(keys.length)}`
      )

    if (keys.length > 0) {
      void generate()
      return
    }
    setConfirmRequest({
      title: '¿Generar una base de datos vacía?',
      description:
        'La lista no tiene llaves. El archivo solo llevará el CRC y, al cargarlo en el LMU, ningún conductor quedará autorizado.',
      confirmLabel: 'Generar vacía',
      onConfirm: () => void generate()
    })
  }

  function handleExportExcel(): void {
    void saveBytes(
      () => buildKeysWorkbook(keys),
      defaultExcelFileName(),
      EXCEL_FILTERS,
      `${countKeys(keys.length)} exportada${keys.length === 1 ? '' : 's'} a Excel`
    )
  }

  return (
    <TooltipProvider>
      <div className="flex h-full flex-col">
        <header className="flex items-baseline gap-3 border-b border-border px-6 py-3.5">
          <h1 className="font-display text-xl font-semibold tracking-tight">DriverID</h1>
          <p className="text-sm text-muted-foreground">
            Base de datos de iButtons compatible con dispositivos LMU
          </p>
          <div className="ml-auto self-center">
            <ThemeToggle preference={theme.preference} onChange={theme.setPreference} />
          </div>
        </header>

        <div className="flex min-h-0 flex-1">
          <aside className="w-90 shrink-0 overflow-y-auto border-r border-border">
            <ReaderPanel reader={reader} />
            <ManualEntry existingIds={existingIds} onAdd={handleManualAdd} />
            <FileActions
              hasKeys={keys.length > 0}
              isSaving={isSaving}
              onOpenFile={(file) => void handleOpenFile(file)}
              onGenerate={handleGenerate}
              onExportExcel={handleExportExcel}
            />
          </aside>

          <main className="flex min-w-0 flex-1 flex-col bg-card">
            <KeysTable
              keys={keys}
              highlightedId={highlightedId}
              onRemove={handleRemoveRequest}
              onClearRequest={handleClearRequest}
              onRemoveSelectedRequest={handleRemoveSelectedRequest}
            />
          </main>
        </div>
      </div>

      <ConfirmDialog request={confirmRequest} onClose={() => setConfirmRequest(null)} />
      <Toaster position="bottom-right" theme={theme.resolvedTheme} richColors closeButton />
    </TooltipProvider>
  )
}

export default App
