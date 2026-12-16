import { useEffect, useMemo, useRef, useState } from 'react'
import { createColumnHelper, tableFeatures, useTable } from '@tanstack/react-table'
import { KeyRound, Search, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { Input } from '@renderer/components/ui/input'
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@renderer/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@renderer/components/ui/tooltip'
import { countKeys, formatId } from '@renderer/lib/format'
import { headerCheckState, keepExisting, toggleIds } from '@renderer/lib/selection'
import { cn } from '@renderer/lib/utils'
import { isVerifiedDs1990a } from '@shared/ibutton'

interface KeyRow {
  /** Position in the full list, starting at 1 (does not change when filtering). */
  position: number
  id: string
  isVerified: boolean
}

interface KeysTableProps {
  keys: readonly string[]
  /** Last key added: it is highlighted and scrolled into view. */
  highlightedId: string | null
  onRemove(id: string): void
  onClearRequest(): void
  /** Asks to delete the selected keys; `onRemoved` clears the selection once confirmed. */
  onRemoveSelectedRequest(ids: string[], onRemoved: () => void): void
}

// TanStack Table v9 needs stable `features` and `columns` (outside the component).
const features = tableFeatures({})
const columnHelper = createColumnHelper<typeof features, KeyRow>()

/** Width and alignment of each column (header and cells). */
const COLUMN_LAYOUT: Record<string, string> = {
  select: 'w-10 pl-6',
  position: 'w-12 text-right',
  id: '',
  isVerified: 'w-44',
  actions: 'w-14 pr-4 text-right'
}

/** Typography applied only to cells. */
const CELL_TEXT: Record<string, string> = {
  position: 'font-mono text-muted-foreground tabular-nums',
  id: 'font-mono text-[0.95rem] tracking-wide'
}

function VerificationMark({ isVerified }: { isVerified: boolean }): React.JSX.Element {
  if (isVerified) {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm text-success">
        <ShieldCheck className="size-4" aria-hidden /> Verificada
      </span>
    )
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          className="inline-flex items-center gap-1.5 rounded-sm bg-warning-soft px-1.5 py-0.5 text-sm text-warning"
        >
          <ShieldAlert className="size-4" aria-hidden /> No verificada
        </span>
      </TooltipTrigger>
      <TooltipContent>
        El CRC8 o el family code (01) no corresponden a una DS1990A. Revisa que esté bien escrita.
      </TooltipContent>
    </Tooltip>
  )
}

function matchesQuery(id: string, query: string): boolean {
  const normalized = query.replace(/[^0-9a-f]/gi, '').toLowerCase()
  return normalized.length === 0 || id.includes(normalized)
}

export function KeysTable({
  keys,
  highlightedId,
  onRemove,
  onClearRequest,
  onRemoveSelectedRequest
}: KeysTableProps): React.JSX.Element {
  const [query, setQuery] = useState('')
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set())
  const highlightedRowRef = useRef<HTMLTableRowElement>(null)

  // Keys that leave the list (trash, file load) leave the selection too. Done
  // while rendering, as React recommends for state derived from a prop change.
  const [selectionKeys, setSelectionKeys] = useState(keys)
  if (selectionKeys !== keys) {
    setSelectionKeys(keys)
    setSelectedIds(keepExisting(selectedIds, keys))
  }

  const rows = useMemo<KeyRow[]>(
    () =>
      keys
        .map((id, index) => ({ position: index + 1, id, isVerified: isVerifiedDs1990a(id) }))
        .filter((row) => matchesQuery(row.id, query)),
    [keys, query]
  )

  const visibleIds = useMemo(() => rows.map((row) => row.id), [rows])
  const headerState = headerCheckState(visibleIds, selectedIds)
  const selectedInList = keys.filter((id) => selectedIds.has(id))

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.display({
          id: 'select',
          header: () => (
            <Checkbox
              checked={headerState}
              onCheckedChange={(checked) =>
                setSelectedIds((selected) => toggleIds(selected, visibleIds, checked === true))
              }
              aria-label="Seleccionar todas las llaves visibles"
            />
          ),
          cell: (context) => {
            const { id } = context.row.original
            return (
              <Checkbox
                checked={selectedIds.has(id)}
                onCheckedChange={(checked) =>
                  setSelectedIds((selected) => toggleIds(selected, [id], checked === true))
                }
                aria-label={`Seleccionar la llave ${formatId(id)}`}
              />
            )
          }
        }),
        columnHelper.accessor('position', { header: '#' }),
        columnHelper.accessor('id', {
          header: 'ID de la llave',
          cell: (context) => <span data-selectable>{formatId(context.getValue())}</span>
        }),
        columnHelper.accessor('isVerified', {
          header: 'Comprobación',
          cell: (context) => <VerificationMark isVerified={context.getValue()} />
        }),
        columnHelper.display({
          id: 'actions',
          header: () => <span className="sr-only">Acciones</span>,
          cell: (context) => (
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              aria-label={`Quitar la llave ${formatId(context.row.original.id)}`}
              onClick={() => onRemove(context.row.original.id)}
            >
              <Trash2 />
            </Button>
          )
        })
      ]),
    [onRemove, headerState, selectedIds, visibleIds]
  )

  const table = useTable({ features, columns, data: rows, getRowId: (row) => row.id })

  useEffect(() => {
    highlightedRowRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [highlightedId, keys.length])

  const unverifiedCount = useMemo(() => keys.filter((id) => !isVerifiedDs1990a(id)).length, [keys])

  return (
    <section className="flex min-h-0 flex-1 flex-col" aria-labelledby="keys-heading">
      <header className="flex items-end justify-between gap-6 px-6 pt-6 pb-4">
        <div>
          <h2
            id="keys-heading"
            className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase"
          >
            Lista de llaves
          </h2>
          <p className="mt-1 font-display text-4xl leading-none font-semibold tracking-tight tabular-nums">
            {keys.length}
            <span className="ml-2 text-base font-normal tracking-normal text-muted-foreground">
              {keys.length === 1 ? 'llave' : 'llaves'}
              {unverifiedCount > 0 && ` · ${unverifiedCount} sin verificar`}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          {selectedInList.length > 0 ? (
            <Button
              variant="outline"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() =>
                onRemoveSelectedRequest(selectedInList, () => setSelectedIds(new Set()))
              }
            >
              <Trash2 /> Eliminar seleccionadas ({selectedInList.length})
            </Button>
          ) : (
            <Button
              variant="outline"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={onClearRequest}
              disabled={keys.length === 0}
            >
              <Trash2 /> Limpiar tabla
            </Button>
          )}
          <div className="relative w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar un ID"
              aria-label="Buscar un ID en la lista"
              className="pl-8 font-mono"
              spellCheck={false}
              disabled={keys.length === 0}
            />
          </div>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto border-t border-border">
        {keys.length === 0 ? (
          <EmptyState />
        ) : rows.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-muted-foreground">
            Ninguna de las {countKeys(keys.length)} coincide con “{query}”.
          </p>
        ) : (
          <table className="w-full text-sm">
            <TableHeader className="sticky top-0 z-10 bg-card shadow-[0_1px_0_var(--border)]">
              {table.getHeaderGroups().map((group) => (
                <TableRow key={group.id} className="border-0 hover:bg-transparent">
                  {group.headers.map((header) => (
                    <TableHead
                      key={header.id}
                      scope="col"
                      className={cn(
                        'h-9 text-xs font-semibold text-muted-foreground',
                        COLUMN_LAYOUT[header.column.id]
                      )}
                    >
                      <table.FlexRender header={header} />
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows.map((row) => {
                const isHighlighted = row.original.id === highlightedId
                return (
                  <TableRow
                    key={row.id}
                    data-state={selectedIds.has(row.original.id) ? 'selected' : undefined}
                    ref={isHighlighted ? highlightedRowRef : undefined}
                    className={cn('group', isHighlighted && 'animate-row-flash')}
                  >
                    {row.getAllCells().map((cell) => (
                      <TableCell
                        key={cell.id}
                        className={cn(
                          'py-1.5',
                          COLUMN_LAYOUT[cell.column.id],
                          CELL_TEXT[cell.column.id]
                        )}
                      >
                        <table.FlexRender cell={cell} />
                      </TableCell>
                    ))}
                  </TableRow>
                )
              })}
            </TableBody>
          </table>
        )}
      </div>
    </section>
  )
}

function EmptyState(): React.JSX.Element {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      <KeyRound className="size-9 text-input" strokeWidth={1.5} aria-hidden />
      <p className="font-display text-lg font-semibold">La lista está vacía</p>
      <p className="max-w-sm text-sm text-muted-foreground">
        Carga el listado de llaves que ya tiene el LMU, conecta el lector y apoya una llave, o
        escribe un ID a mano.
      </p>
    </div>
  )
}
