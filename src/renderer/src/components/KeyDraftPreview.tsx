import { CopyX, ShieldAlert, ShieldCheck } from 'lucide-react'
import { formatId } from '@renderer/lib/format'
import { cn } from '@renderer/lib/utils'
import { ID_HEX_LENGTH, isVerifiedDs1990a, splitManualDraft } from '@shared/ibutton'

interface KeyDraftPreviewProps {
  /** What is typed in the input: hex only, uppercase. */
  value: string
  /** Keys already in the list (lowercase, as stored). */
  existingIds: ReadonlySet<string>
}

type DraftStatus = 'verified' | 'unverified' | 'in-list' | 'repeated'

const STATUS_LABEL: Record<DraftStatus, string> = {
  verified: 'Verificada',
  unverified: 'No verificada',
  'in-list': 'Ya en la lista',
  repeated: 'Repetida'
}

/** One ID per line: compact mono that fits the side column without wrapping. */
const ID_TEXT = 'font-mono text-[0.8rem] whitespace-nowrap'

function draftStatus(id: string, existingIds: ReadonlySet<string>, seen: Set<string>): DraftStatus {
  if (existingIds.has(id)) return 'in-list'
  if (seen.has(id)) return 'repeated'
  return isVerifiedDs1990a(id) ? 'verified' : 'unverified'
}

function StatusIcon({ status }: { status: DraftStatus }): React.JSX.Element {
  const className = 'size-3.5 shrink-0'
  if (status === 'verified')
    return <ShieldCheck className={cn(className, 'text-success')} aria-hidden />
  if (status === 'unverified')
    return <ShieldAlert className={cn(className, 'text-warning')} aria-hidden />
  return <CopyX className={cn(className, 'text-muted-foreground')} aria-hidden />
}

/** The incomplete ID with its missing characters as blanks: "5F 00 1_ __ …". */
function PartialId({ partial }: { partial: string }): React.JSX.Element {
  const bytes = formatId(partial.padEnd(ID_HEX_LENGTH, '_')).split(' ')
  return (
    <span className={ID_TEXT}>
      {bytes.map((pair, byteIndex) => (
        <span key={byteIndex}>
          {byteIndex > 0 && ' '}
          {[...pair].map((char, charIndex) =>
            char === '_' ? (
              <span key={charIndex} className="text-muted-foreground/60">
                _
              </span>
            ) : (
              char
            )
          )}
        </span>
      ))}
    </span>
  )
}

/**
 * Shows, below the manual input, each complete key on its own line and the
 * last incomplete one with its gaps, so a missing character is not mistaken
 * between keys.
 */
export function KeyDraftPreview({
  value,
  existingIds
}: KeyDraftPreviewProps): React.JSX.Element | null {
  if (value.length === 0) return null

  const { complete, partial } = splitManualDraft(value.toLowerCase())
  const seen = new Set<string>()
  const rows = complete.map((id) => {
    const status = draftStatus(id, existingIds, seen)
    seen.add(id)
    return { id, status }
  })

  return (
    <ul
      aria-label="Vista previa de las llaves escritas"
      className="mt-2 max-h-44 space-y-1 overflow-y-auto"
    >
      {rows.map(({ id, status }, index) => {
        const isDuplicate = status === 'in-list' || status === 'repeated'
        return (
          <li
            key={`${index}-${id}`}
            className="flex items-center gap-2 rounded-md border border-border bg-card px-2 py-1 text-sm"
          >
            <StatusIcon status={status} />
            <span className={cn(ID_TEXT, isDuplicate && 'text-muted-foreground line-through')}>
              {formatId(id)}
            </span>
            {/* A verified key needs no text: the green shield is enough to see. */}
            <span
              className={cn(
                'ml-auto text-xs whitespace-nowrap',
                status === 'verified' ? 'sr-only' : 'text-muted-foreground',
                status === 'unverified' && 'text-warning'
              )}
            >
              {STATUS_LABEL[status]}
            </span>
          </li>
        )
      })}
      {partial.length > 0 && (
        <li className="flex items-center gap-2 rounded-md border border-dashed border-warning/50 bg-warning-soft px-2 py-1 text-sm">
          <span className="size-3.5 shrink-0" aria-hidden />
          <PartialId partial={partial} />
          <span className="ml-auto text-xs whitespace-nowrap text-warning tabular-nums">
            {partial.length} de {ID_HEX_LENGTH}
          </span>
        </li>
      )}
    </ul>
  )
}
