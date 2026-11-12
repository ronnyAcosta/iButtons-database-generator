import { useRef } from 'react'
import { FileDown, FileSpreadsheet, FolderOpen } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { Panel } from './Panel'

interface FileActionsProps {
  hasKeys: boolean
  isSaving: boolean
  onOpenFile(file: File): void
  onGenerate(): void
  onExportExcel(): void
}

export function FileActions({
  hasKeys,
  isSaving,
  onOpenFile,
  onGenerate,
  onExportExcel
}: FileActionsProps): React.JSX.Element {
  const fileInputRef = useRef<HTMLInputElement>(null)

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0]
    // Se limpia para poder volver a elegir el mismo archivo.
    event.target.value = ''
    if (file) onOpenFile(file)
  }

  return (
    <Panel step="03" title="Archivo">
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        onChange={handleFileChange}
        aria-hidden
        tabIndex={-1}
      />
      <div className="flex flex-col gap-2">
        <Button
          variant="outline"
          className="justify-start"
          onClick={() => fileInputRef.current?.click()}
        >
          <FolderOpen /> Abrir base de datos…
        </Button>
        <Button
          variant="outline"
          className="justify-start"
          onClick={onExportExcel}
          disabled={!hasKeys || isSaving}
        >
          <FileSpreadsheet /> Exportar a Excel…
        </Button>
        <Button size="lg" className="mt-2 justify-start" onClick={onGenerate} disabled={isSaving}>
          <FileDown /> Generar base de datos…
        </Button>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        El archivo generado lleva las llaves de la lista y su CRC recalculado.
      </p>
    </Panel>
  )
}
