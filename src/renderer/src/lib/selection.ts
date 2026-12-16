/** Selection of rows in the keys table, by ID. Every function returns a new set. */

/** State of the header checkbox for the rows on screen (search applied). */
export function headerCheckState(
  visibleIds: readonly string[],
  selected: ReadonlySet<string>
): boolean | 'indeterminate' {
  const selectedCount = visibleIds.filter((id) => selected.has(id)).length
  if (selectedCount === 0) return false
  return selectedCount === visibleIds.length ? true : 'indeterminate'
}

export function toggleIds(
  selected: ReadonlySet<string>,
  ids: readonly string[],
  isChecked: boolean
): Set<string> {
  const next = new Set(selected)
  for (const id of ids) {
    if (isChecked) next.add(id)
    else next.delete(id)
  }
  return next
}

/**
 * Drops the IDs that left the list, so a key added again is not selected.
 * Returns the same set when nothing changed, so React skips the re-render.
 */
export function keepExisting(
  selected: ReadonlySet<string>,
  keys: readonly string[]
): ReadonlySet<string> {
  const present = new Set(keys)
  const kept = [...selected].filter((id) => present.has(id))
  return kept.length === selected.size ? selected : new Set(kept)
}
