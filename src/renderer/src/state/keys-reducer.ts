export type KeysAction =
  | { type: 'add'; ids: readonly string[] }
  | { type: 'remove'; id: string }
  | { type: 'removeMany'; ids: readonly string[] }
  | { type: 'replaceAll'; ids: readonly string[] }
  | { type: 'clear' }

export interface AddKeysResult {
  keys: string[]
  added: string[]
  duplicates: string[]
}

/**
 * Adds IDs to the list without repeating any, and reports which ones were added
 * and which were already there. The UI uses it for notices; the reducer, for state.
 */
export function addKeys(current: readonly string[], incoming: readonly string[]): AddKeysResult {
  const seen = new Set(current)
  const added: string[] = []
  const duplicates: string[] = []

  for (const id of incoming) {
    if (seen.has(id)) {
      duplicates.push(id)
    } else {
      seen.add(id)
      added.push(id)
    }
  }

  return { keys: [...current, ...added], added, duplicates }
}

export function keysReducer(state: readonly string[], action: KeysAction): readonly string[] {
  switch (action.type) {
    case 'add':
      return addKeys(state, action.ids).keys
    case 'remove':
      return state.filter((id) => id !== action.id)
    case 'removeMany': {
      const toRemove = new Set(action.ids)
      return state.filter((id) => !toRemove.has(id))
    }
    case 'replaceAll':
      return addKeys([], action.ids).keys
    case 'clear':
      return []
  }
}
