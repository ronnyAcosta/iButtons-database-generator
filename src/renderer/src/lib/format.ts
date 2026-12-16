/** Shows an ID in uppercase, split by bytes: "A7 00 00 12 34 56 AB 01". */
export function formatId(id: string): string {
  return (id.toUpperCase().match(/.{1,2}/g) ?? []).join(' ')
}

/** "1 llave" / "3 llaves". */
export function countKeys(count: number): string {
  return `${count} ${count === 1 ? 'llave' : 'llaves'}`
}

function dateStamp(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`
}

/** Without extension: that is how the LMU key lists are stored. */
export function defaultDatabaseFileName(date: Date = new Date()): string {
  return `driverid-db-${dateStamp(date)}`
}

export function defaultExcelFileName(date: Date = new Date()): string {
  return `driverid-llaves-${dateStamp(date)}.xlsx`
}
