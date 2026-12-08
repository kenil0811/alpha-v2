// Something an agent wrote, as a file the person keeps (Export, files step 3): its Markdown made
// into a Word document, or printed as a PDF by Alpha's own browser, as a page prints. Headings,
// paragraphs, lists, tables, quotes and code come over. Rows of data go as tables (tables.ts).
import { renderPage } from '@alpha/connector-sdk'
import {
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx'
import { marked, type Token, type Tokens } from 'marked'

const LEVELS = [
  HeadingLevel.HEADING_1,
  HeadingLevel.HEADING_2,
  HeadingLevel.HEADING_3,
  HeadingLevel.HEADING_4,
  HeadingLevel.HEADING_5,
  HeadingLevel.HEADING_6,
] as const

// A run of words with its marks: bold, italic, code.
function runs(tokens: Token[] | undefined, marks: { bold?: boolean; italics?: boolean } = {}) {
  const out: TextRun[] = []
  for (const t of tokens ?? []) {
    if (t.type === 'strong')
      out.push(...runs((t as Tokens.Strong).tokens, { ...marks, bold: true }))
    else if (t.type === 'em')
      out.push(...runs((t as Tokens.Em).tokens, { ...marks, italics: true }))
    else if (t.type === 'codespan')
      out.push(new TextRun({ text: (t as Tokens.Codespan).text, font: 'Menlo', ...marks }))
    else if (t.type === 'br') out.push(new TextRun({ text: '', break: 1 }))
    else if ('tokens' in t && Array.isArray(t.tokens)) out.push(...runs(t.tokens as Token[], marks))
    else out.push(new TextRun({ text: 'text' in t ? String(t.text) : t.raw, ...marks }))
  }
  return out
}

function blocks(tokens: Token[]): (Paragraph | Table)[] {
  const out: (Paragraph | Table)[] = []
  for (const t of tokens) {
    if (t.type === 'heading') {
      const h = t as Tokens.Heading
      out.push(
        new Paragraph({
          heading: LEVELS[Math.min(Math.max(h.depth, 1), 6) - 1] ?? HeadingLevel.HEADING_1,
          children: runs(h.tokens),
        }),
      )
    } else if (t.type === 'paragraph')
      out.push(new Paragraph({ children: runs((t as Tokens.Paragraph).tokens) }))
    else if (t.type === 'list') {
      const l = t as Tokens.List
      l.items.forEach((item, i) => {
        const words = item.tokens.flatMap((x) => ('tokens' in x && x.tokens ? x.tokens : [x]))
        out.push(
          new Paragraph({
            children: [
              new TextRun(l.ordered ? `${Number(l.start || 1) + i}. ` : '• '),
              ...runs(words),
            ],
            indent: { left: 360, hanging: 360 },
          }),
        )
      })
    } else if (t.type === 'table') {
      const tb = t as Tokens.Table
      const row = (cells: Tokens.TableCell[], bold: boolean) =>
        new TableRow({
          children: cells.map(
            (c) =>
              new TableCell({ children: [new Paragraph({ children: runs(c.tokens, { bold }) })] }),
          ),
        })
      out.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [row(tb.header, true), ...tb.rows.map((r) => row(r, false))],
        }),
      )
    } else if (t.type === 'blockquote') out.push(...blocks((t as Tokens.Blockquote).tokens))
    else if (t.type === 'code')
      for (const line of (t as Tokens.Code).text.split('\n'))
        out.push(new Paragraph({ children: [new TextRun({ text: line, font: 'Menlo' })] }))
    else if (t.type === 'hr') out.push(new Paragraph({ thematicBreak: true, children: [] }))
  }
  return out
}

// A Word document of the Markdown, titled as the file is.
export async function wordOf(markdown: string, title: string): Promise<Uint8Array> {
  const doc = new Document({
    title,
    sections: [{ children: blocks(marked.lexer(markdown)) }],
  })
  return new Uint8Array(await Packer.toBuffer(doc))
}

export const LOOK = `body{font:11pt/1.5 -apple-system,"Helvetica Neue",Arial,sans-serif;color:#1a1a1a;margin:0 1pt}
h1{font-size:20pt;margin:0 0 12pt}h2{font-size:15pt;margin:18pt 0 8pt}h3{font-size:12pt;margin:14pt 0 6pt}
table{border-collapse:collapse;width:100%;margin:8pt 0}th,td{border:0.5pt solid #ccc;padding:4pt 6pt;text-align:left;vertical-align:top}
th{font-weight:600}code,pre{font-family:Menlo,monospace;font-size:9.5pt}pre{white-space:pre-wrap}
blockquote{margin:8pt 0;padding-left:10pt;border-left:2pt solid #ddd;color:#555}`

export const escaped = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c)

// A PDF of the Markdown, printed by Alpha's own browser. Raw HTML in it is shown as words, never run.
export async function pdfOf(
  markdown: string,
  title: string,
  browsers: string,
): Promise<Uint8Array> {
  const body = await marked.parse(markdown, {
    async: true,
    renderer: Object.assign(new marked.Renderer(), {
      html: ({ text }: Tokens.HTML) => escaped(text),
    }),
  })
  // the browser prints once the page says it has drawn itself, as a page made with the kit does
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escaped(title)}</title><style>${LOOK}</style></head><body>${body}<script>window.alphaReady = true</script></body></html>`
  return new Uint8Array(
    await renderPage(browsers, html, { as: 'pdf', ask: async () => JSON.stringify({}) }),
  )
}
