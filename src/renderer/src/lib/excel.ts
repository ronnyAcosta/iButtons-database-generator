import { isVerifiedDs1990a } from '@shared/ibutton'

/** Builds the .xlsx with the list of keys and returns its bytes. */
export async function buildKeysWorkbook(ids: readonly string[]): Promise<Uint8Array> {
  // ExcelJS is heavy: it is loaded only when the user exports.
  const { default: ExcelJS } = await import('exceljs/dist/exceljs.min.js')

  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Llaves')

  sheet.columns = [
    { header: '#', key: 'index', width: 8 },
    { header: 'ID', key: 'id', width: 24 },
    { header: 'Verificada (CRC8 y family code)', key: 'verified', width: 34 }
  ]
  sheet.getRow(1).font = { bold: true }

  // The ID is written as text so Excel does not turn it into a number.
  sheet.addRows(
    ids.map((id, position) => ({
      index: position + 1,
      id: id.toUpperCase(),
      verified: isVerifiedDs1990a(id) ? 'Sí' : 'No'
    }))
  )

  return new Uint8Array(await workbook.xlsx.writeBuffer())
}
