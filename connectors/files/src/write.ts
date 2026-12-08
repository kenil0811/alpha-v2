// A table as a file the person keeps (Export): CSV, or an Excel workbook (SheetJS), of
// exactly the rows and columns they were looking at. Numbers stay numbers in Excel.
import * as XLSX from 'xlsx'

export type Cell = string | number | null

export function sheetBytes(
  name: string,
  header: string[],
  rows: Cell[][],
  as: 'csv' | 'xlsx',
): Uint8Array {
  const ws = XLSX.utils.aoa_to_sheet([header, ...rows])
  if (as === 'csv') return new TextEncoder().encode(XLSX.utils.sheet_to_csv(ws))
  const book = XLSX.utils.book_new()
  // a sheet's name is at most 31 characters, without : \ / ? * [ ]
  XLSX.utils.book_append_sheet(book, ws, name.replace(/[:\\/?*[\]]/g, ' ').slice(0, 31) || 'Sheet')
  return new Uint8Array(XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer)
}

// Excel's own limits: rows on a sheet (the header's row counted) and characters in a cell. A sheet
// past either is written as a CSV beside the workbook, never cut.
export const EXCEL_ROWS = 1_048_576
export const EXCEL_CELL = 32_767

export interface SheetOut {
  name: string
  header: string[]
  rows: (Cell | boolean)[][]
}

// A sheet's name as Excel takes it: at most 31 characters, none of : \ / ? * [ ], and no two
// alike in one workbook, whatever their case.
export function sheetNames(names: string[]): string[] {
  const seen = new Set<string>()
  return names.map((n) => {
    const base =
      n
        .replace(/[:\\/?*[\]]/g, ' ')
        .trim()
        .slice(0, 31) || 'Sheet'
    let name = base
    for (let i = 2; seen.has(name.toLowerCase()); i++)
      name = `${base.slice(0, 31 - ` ${i}`.length)} ${i}`
    seen.add(name.toLowerCase())
    return name
  })
}

// A workbook of several sheets, in their order, each a header and its rows; numbers stay numbers.
export function bookBytes(sheets: SheetOut[]): Uint8Array {
  const book = XLSX.utils.book_new()
  const names = sheetNames(sheets.map((s) => s.name))
  sheets.forEach((s, i) => {
    const ws = XLSX.utils.aoa_to_sheet(s.header.length ? [s.header, ...s.rows] : s.rows)
    XLSX.utils.book_append_sheet(book, ws, names[i])
  })
  return new Uint8Array(XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer)
}

// One sheet as CSV.
export function csvBytes(s: SheetOut): Uint8Array {
  const ws = XLSX.utils.aoa_to_sheet(s.header.length ? [s.header, ...s.rows] : s.rows)
  return new TextEncoder().encode(XLSX.utils.sheet_to_csv(ws))
}

const MARKER = '\u0001Sh33tJ5'

// Several files as one zip, each by its name (a name twice gets a number). SheetJS keeps a marker
// in the container it starts with, and leaves it out of the zip it writes.
export function zipBytes(files: { name: string; bytes: Uint8Array }[]): Uint8Array {
  const zip = XLSX.CFB.utils.cfb_new()
  const seen = new Set<string>()
  for (const f of files) {
    const dot = f.name.lastIndexOf('.')
    const [stem, end] = dot > 0 ? [f.name.slice(0, dot), f.name.slice(dot)] : [f.name, '']
    let name = f.name
    for (let i = 2; seen.has(name.toLowerCase()); i++) name = `${stem} ${i}${end}`
    seen.add(name.toLowerCase())
    XLSX.CFB.utils.cfb_add(zip, name, f.bytes)
  }
  const out = XLSX.CFB.write(zip, { type: 'array', fileType: 'zip', compression: true })
  return out instanceof Uint8Array ? out : new Uint8Array(out as ArrayLike<number>)
}

// What a workbook or a zip holds, read back: each sheet's name and its rows under the header, and
// each file in a zip. For checks that a file holds every row.
export function readBack(bytes: Uint8Array): { file: string; sheet: string; rows: number }[] {
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b
  const book = (name: string, b: Uint8Array) => {
    const wb = XLSX.read(b, { type: 'array' })
    return wb.SheetNames.map((sheet) => {
      const ws = wb.Sheets[sheet]
      const range = ws?.['!ref'] ? XLSX.utils.decode_range(ws['!ref']) : null
      return { file: name, sheet, rows: range ? range.e.r : 0 }
    })
  }
  if (!isZip) return book('', bytes)
  const zip = XLSX.CFB.read(bytes, { type: 'array' })
  // a workbook is itself a zip: one whose entries are a workbook's parts is read as one
  if (zip.FullPaths.some((p: string) => /\/xl\/workbook\.xml$/.test(p))) return book('', bytes)
  return zip.FileIndex.flatMap((e: { type: number; content?: unknown }, i: number) => {
    const path = zip.FullPaths[i] ?? ''
    if (e.type !== 2 || !e.content) return []
    const name = path.replace(/^.*\//, '')
    // SheetJS's own marker in every container it reads, never written in a zip
    if (name === MARKER) return []
    const content = new Uint8Array(e.content as ArrayLike<number>)
    if (/\.xlsx$/i.test(name)) return book(name, content)
    if (/\.csv$/i.test(name)) {
      const ws = XLSX.read(content, { type: 'array' }).Sheets.Sheet1
      const range = ws?.['!ref'] ? XLSX.utils.decode_range(ws['!ref']) : null
      return [{ file: name, sheet: name.replace(/\.csv$/i, ''), rows: range ? range.e.r : 0 }]
    }
    return [{ file: name, sheet: '', rows: 0 }]
  })
}

// One file inside a zip (a Word document's word/document.xml), as text. For checks of what a
// document made from rows holds.
export function zipText(bytes: Uint8Array, entry: string): string | null {
  const zip = XLSX.CFB.read(bytes, { type: 'array' })
  const at = zip.FullPaths.findIndex((p: string) => p.endsWith(`/${entry}`))
  const content = at < 0 ? undefined : zip.FileIndex[at]?.content
  return content ? Buffer.from(content as Uint8Array).toString('utf8') : null
}
