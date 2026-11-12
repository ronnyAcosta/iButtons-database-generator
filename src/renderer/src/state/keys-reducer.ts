export type KeysAction =
  | { type: 'add'; ids: readonly string[] }
  | { type: 'remove'; id: string }
  | { type: 'replaceAll'; ids: readonly string[] }
  | { type: 'clear' }

export interface AddKeysResult {
  keys: string[]
  added: string[]
  duplicates: string[]
}

/**
 * Agrega IDs a la lista sin repetir ninguno y dice cuáles entraron y cuáles ya
 * estaban. La UI lo usa para decidir qué avisar; el reducer, para el estado.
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
    case 'replaceAll':
      return addKeys([], action.ids).keys
    case 'clear':
      return []
  }
}
