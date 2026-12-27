import { uid, type Item } from './model'
import { paise } from './money'
export async function spreadsheet(name: string, headers: string[], rows: (string | number)[][]) {
  const { Workbook } = await import('exceljs')
  const book = new Workbook()
  const sheet = book.addWorksheet('Tavlo')
  sheet.addRow(headers)
  sheet.addRows(rows)
  sheet.getRow(1).font = { bold: true }
  sheet.columns.forEach((c) => {
    c.width = 24
  })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([await book.xlsx.writeBuffer()], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
  )
  a.download = name + '.xlsx'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export const menuColumns = ['Code', 'Item', 'Category', 'Price (INR)', 'Diet', 'Station']
export async function importMenu(file: File, menu: Item[]) {
  if (file.size > 2000000) throw Error('Choose an XLSX file under 2 MB.')
  const { Workbook } = await import('exceljs')
  const book = new Workbook()
  await book.xlsx.load(await file.arrayBuffer())
  const sheet = book.worksheets[0]
  if (!sheet || menuColumns.some((h, i) => sheet.getCell(1, i + 1).text !== h))
    throw Error('Use the columns in the exported menu template.')
  const items: Item[] = []
  sheet.eachRow((row, n) => {
    if (n === 1) return
    const [code, name, category, p, veg, station] = menuColumns.map((_, i) =>
      row.getCell(i + 1).text.trim(),
    )
    if (
      !code ||
      !category ||
      !name ||
      !station ||
      !['Veg', 'Non-veg', 'Egg'].includes(veg) ||
      items.some((i) => i.code === code)
    )
      throw Error('Check row ' + n + ' for missing values, duplicate codes or invalid diet.')
    const prev = menu.find((i) => i.code === code)
    items.push({ id: uid(), available: true, ...prev, code, name, category, price: paise(p), veg, station })
  })
  if (!items.length) throw Error('The sheet has no items.')
  return items
}
