import { isVerifiedDs1990a } from '@shared/ibutton'

/** Genera el .xlsx con la lista de llaves y devuelve sus bytes. */
export async function buildKeysWorkbook(ids: readonly string[]): Promise<Uint8Array> {
  // ExcelJS pesa bastante: se carga solo cuando el usuario exporta.
  const { default: ExcelJS } = await import('exceljs/dist/exceljs.min.js')

  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Llaves')

  sheet.columns = [
    { header: '#', key: 'index', width: 8 },
    { header: 'ID', key: 'id', width: 24 },
    { header: 'Verificada (CRC8 y family code)', key: 'verified', width: 34 }
  ]
  sheet.getRow(1).font = { bold: true }

  // El ID va como texto para que Excel no lo convierta en número.
  sheet.addRows(
    ids.map((id, position) => ({
      index: position + 1,
      id: id.toUpperCase(),
      verified: isVerifiedDs1990a(id) ? 'Sí' : 'No'
    }))
  )

  return new Uint8Array(await workbook.xlsx.writeBuffer())
}
