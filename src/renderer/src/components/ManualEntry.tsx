import { useId, useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/input'
import { Label } from '@renderer/components/ui/label'
import { countKeys } from '@renderer/lib/format'
import { ID_HEX_LENGTH, parseManualInput, type ManualInputError } from '@shared/ibutton'
import { KeyDraftPreview } from './KeyDraftPreview'
import { Panel } from './Panel'

interface ManualEntryProps {
  /** Keys already in the list, to flag duplicates while typing. */
  existingIds: ReadonlySet<string>
  onAdd(ids: string[]): void
}

const ERROR_MESSAGES: Record<ManualInputError, string> = {
  empty: 'Escribe al menos un ID.',
  'invalid-chars': 'Solo se admiten caracteres hexadecimales (0-9, A-F).',
  incomplete: `Cada ID tiene ${ID_HEX_LENGTH} caracteres; faltan caracteres para completar el último.`
}

/** Keeps only hex characters, as the old app did while typing. */
function keepHexOnly(value: string): string {
  return value.replace(/[^0-9a-fA-F]/g, '').toUpperCase()
}

function describeProgress(length: number): string {
  if (length === 0)
    return `${ID_HEX_LENGTH} caracteres hex por llave. Puedes pegar varias seguidas.`
  const complete = Math.floor(length / ID_HEX_LENGTH)
  const remainder = length % ID_HEX_LENGTH
  const ready = `${countKeys(complete)} lista${complete === 1 ? '' : 's'}`
  if (remainder === 0) return `${ready} para agregar.`
  const missing = ID_HEX_LENGTH - remainder
  const missingText = `Falta${missing === 1 ? '' : 'n'} ${missing} caracter${missing === 1 ? '' : 'es'} en la última llave.`
  return complete > 0 ? `${ready} · ${missingText}` : missingText
}

export function ManualEntry({ existingIds, onAdd }: ManualEntryProps): React.JSX.Element {
  const inputId = useId()
  const hintId = useId()
  const [value, setValue] = useState('')
  const [error, setError] = useState<ManualInputError | null>(null)

  function handleSubmit(event: React.FormEvent): void {
    event.preventDefault()
    const result = parseManualInput(value)
    if (!result.ok) {
      setError(result.error)
      return
    }
    onAdd(result.ids)
    setValue('')
    setError(null)
  }

  return (
    <Panel step="02" title="Agregar manualmente">
      <form onSubmit={handleSubmit} noValidate>
        <Label htmlFor={inputId} className="sr-only">
          ID de la llave
        </Label>
        <div className="flex gap-2">
          <Input
            id={inputId}
            value={value}
            onChange={(event) => {
              setValue(keepHexOnly(event.target.value))
              setError(null)
            }}
            placeholder="A70000123456AB01"
            className="min-w-0 flex-1 font-mono tracking-wide"
            spellCheck={false}
            autoComplete="off"
            aria-invalid={error !== null}
            aria-describedby={hintId}
          />
          <Button type="submit" variant="secondary" disabled={value.length === 0}>
            <Plus /> Agregar
          </Button>
        </div>
        <KeyDraftPreview value={value} existingIds={existingIds} />
        <p
          id={hintId}
          className={error ? 'mt-2 text-sm text-destructive' : 'mt-2 text-sm text-muted-foreground'}
          role={error ? 'alert' : undefined}
        >
          {error ? ERROR_MESSAGES[error] : describeProgress(value.length)}
        </p>
      </form>
    </Panel>
  )
}
