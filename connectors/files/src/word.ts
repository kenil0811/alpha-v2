// A Word document (.docx) read into its lines, in order, each with its place: a paragraph a line,
// a heading marked as one (# for the first level), an item of a list by its dash, and a table a
// line for each row, its cells parted by a bar. What is struck out, the fields' own codes and a
// drawing's second copy of its words are left out. The file is a zip, which SheetJS opens already.
import * as XLSX from 'xlsx'
import type { Piece } from './read.ts'

const ENTITY: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const plain = (s: string) =>
  s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) =>
    hex || dec ? String.fromCodePoint(parseInt(hex ?? dec, hex ? 16 : 10)) : (ENTITY[name] ?? all),
  )

interface Paragraph {
  words: string
  mark: string // what a heading or a list's item starts with
}

export function wordPieces(bytes: Uint8Array): Piece[] {
  const zip = XLSX.CFB.read(Buffer.from(bytes), { type: 'buffer' })
  const found = XLSX.CFB.find(zip, '/word/document.xml')
  if (!found) throw new Error('There is no document in it.')
  const xml = new TextDecoder().decode(Uint8Array.from(found.content as ArrayLike<number>))
  const out: string[] = []
  const open: Paragraph[] = [] // a text box holds paragraphs inside a paragraph
  const rows: string[][] = [] // the table rows open now, one inside another's cell
  let words = false // inside the words of a run
  let copy = 0 // inside a drawing's second copy
  const end = (p: Paragraph) => {
    const said = p.words.replace(/\s+/g, ' ').trim()
    if (!said) return
    const row = rows.at(-1)
    if (row) row[row.length - 1] = [row.at(-1), said].filter(Boolean).join(' ')
    else out.push(`${p.mark}${said}`)
  }
  for (const m of xml.matchAll(/<(\/?)(w|mc):(\w+)([^>]*?)(\/?)>|([^<]+)/g)) {
    const [, close, , tag, attributes = '', alone, text] = m
    if (text !== undefined) {
      const p = open.at(-1)
      if (words && !copy && p) p.words += plain(text)
      continue
    }
    if (tag === 'Fallback') copy += close ? -1 : alone ? 0 : 1
    if (copy) continue
    const p = open.at(-1)
    const value = /w:val="([^"]*)"/.exec(attributes)?.[1] ?? ''
    if (tag === 't') words = !close && !alone
    else if (tag === 'p' && !alone) {
      if (!close) open.push({ words: '', mark: '' })
      else if (p) end(open.pop() as Paragraph)
    } else if (tag === 'pStyle' && p) {
      const level = /^title$/i.test(value) ? 1 : Number(/^heading(\d)$/i.exec(value)?.[1] ?? 0)
      if (level) p.mark = `${'#'.repeat(level)} `
    } else if (tag === 'numPr' && !close && p) p.mark ||= '- '
    else if ((tag === 'tab' || tag === 'br' || tag === 'cr') && p) p.words += ' '
    else if (tag === 'tr' && !close) rows.push([])
    else if (tag === 'tc' && !close) rows.at(-1)?.push('')
    else if (tag === 'tr' && close) {
      const row = (rows.pop() ?? []).join(' | ')
      const outer = rows.at(-1)
      if (!row.replace(/[\s|]/g, '')) continue
      if (outer) outer[outer.length - 1] = [outer.at(-1), row].filter(Boolean).join(' ')
      else out.push(row)
    }
  }
  return out.map((said, i) => ({ position: { line: i + 1 }, words: said }))
}
