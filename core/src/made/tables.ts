// Rows of data as a document the person keeps (Export, 8 Dec): the same sheets a workbook holds,
// the About first, each under its name as a table, its header on every page. A wide list (more than
// six columns) turns the page on its side. Word is written in code; a PDF is printed by Alpha's own
// browser, every cell written as words, never run.
import type { SheetOut } from '@alpha/connector-files'
import { renderPage } from '@alpha/connector-sdk'
import {
  Document,
  HeadingLevel,
  Packer,
  PageOrientation,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx'
import { escaped, LOOK } from './written.ts'

type Cells = string[]

const words = (v: unknown): string => (v === null || v === undefined ? '' : String(v))

// A sheet's tables: its rows split where a row is empty (the About's parts), each padded to its
// widest row, the header heading the first.
function tablesOf(s: SheetOut): { header: Cells | null; rows: Cells[] }[] {
  const out: { header: Cells | null; rows: Cells[] }[] = []
  let rows: Cells[] = []
  const end = () => {
    if (rows.length || (!out.length && s.header.length))
      out.push({ header: out.length || !s.header.length ? null : s.header, rows })
    rows = []
  }
  for (const r of s.rows) {
    if (!r.length) end()
    else rows.push(r.map(words))
  }
  end()
  return out.map((t) => {
    const width = Math.max(t.header?.length ?? 0, ...t.rows.map((r) => r.length))
    const pad = (r: Cells) => [...r, ...Array<string>(width - r.length).fill('')]
    return { header: t.header && pad(t.header), rows: t.rows.map(pad) }
  })
}

const wide = (sheets: SheetOut[]) =>
  sheets.some((s) => Math.max(s.header.length, ...s.rows.map((r) => r.length)) > 6)

// A Word document: the file's name as its title, each sheet a heading and its tables.
export async function tablesWord(sheets: SheetOut[], title: string): Promise<Uint8Array> {
  const cell = (w: string, bold: boolean) =>
    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: w, bold })] })] })
  const children: (Paragraph | Table)[] = [
    new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(title)] }),
  ]
  for (const s of sheets) {
    children.push(
      new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(s.name)] }),
    )
    for (const t of tablesOf(s)) {
      if (!t.header && !t.rows.length) continue
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            ...(t.header
              ? [new TableRow({ tableHeader: true, children: t.header.map((w) => cell(w, true)) })]
              : []),
            ...t.rows.map((r) => new TableRow({ children: r.map((w) => cell(w, false)) })),
          ],
        }),
        new Paragraph({ children: [] }),
      )
    }
  }
  const doc = new Document({
    title,
    sections: [
      {
        properties: wide(sheets)
          ? { page: { size: { orientation: PageOrientation.LANDSCAPE } } }
          : {},
        children,
      },
    ],
  })
  return new Uint8Array(await Packer.toBuffer(doc))
}

// A PDF: the same, as a page Alpha's browser prints.
export async function tablesPdf(
  sheets: SheetOut[],
  title: string,
  browsers: string,
): Promise<Uint8Array> {
  const row = (r: Cells, tag: 'th' | 'td') =>
    `<tr>${r.map((w) => `<${tag}>${escaped(w)}</${tag}>`).join('')}</tr>`
  const body = sheets
    .map(
      (s) =>
        `<h2>${escaped(s.name)}</h2>${tablesOf(s)
          .filter((t) => t.header || t.rows.length)
          .map(
            (t) =>
              `<table>${t.header ? `<thead>${row(t.header, 'th')}</thead>` : ''}<tbody>${t.rows.map((r) => row(r, 'td')).join('')}</tbody></table>`,
          )
          .join('')}`,
    )
    .join('')
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escaped(title)}</title><style>${LOOK}table{font-size:9pt}td{word-break:break-word}</style></head><body><h1>${escaped(title)}</h1>${body}<script>window.alphaReady = true</script></body></html>`
  return new Uint8Array(
    await renderPage(browsers, html, {
      as: 'pdf',
      landscape: wide(sheets),
      ask: async () => JSON.stringify({}),
    }),
  )
}
