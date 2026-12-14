// Documents in the world: what the person drops is filed at once, read with its places by the
// files connector; a document is read back in pages, and a sheet imported into a table with
// each value's cell as its source.
import { extname } from 'node:path'
import { readBytes, readPdf } from '@alpha/connector-files'
import { config } from '../config.ts'
import { one } from '../world/db.ts'
import type { FileOut } from '../world/files.ts'
import { checkValue, type ProvenanceInput, Refused } from '../world/kinds.ts'
import type { RecordCtx } from '../world/records/index.ts'
import { findField, type Table, type WriteCtx } from '../world/shape/index.ts'
import type { World } from '../world/world.ts'

// PDFs being read now, by file: a second drop of the same bytes waits for the first.
const reading = new Map<string, Promise<void>>()

// What the person drops is filed at once: the file, and its document when readable.
// A PDF is read in the background by Docling (a minute or two the first time, while its
// environment is made); the journal says when it starts and when it is read.
export function takeIn(world: World, bytes: Uint8Array, name: string, mime: string, ctx: WriteCtx) {
  const { file } = world.files.take(bytes, name, mime || 'application/octet-stream', ctx)
  if (extname(name).toLowerCase() === '.pdf') {
    if (!world.files.document(file.hash) && !reading.has(file.hash)) {
      world.line({
        actor: ctx.actor,
        kind: 'filed',
        words: `Reading ${name}…`,
        data: { file: file.hash },
        user: ctx.user ?? null,
      })
      const p = readPdf(bytes, world.paths.envs)
        .then((out) => {
          world.files.addDocument(file.hash, name, 'pdf', out.pieces, ctx)
        })
        .catch((err: unknown) => {
          world.line({
            actor: { kind: 'system' },
            kind: 'error',
            words: `${name} could not be read: ${err instanceof Error ? err.message.split('\n')[0] : String(err)}`,
            data: { file: file.hash },
            user: ctx.user ?? null,
          })
        })
        .finally(() => reading.delete(file.hash))
      reading.set(file.hash, p)
    }
    return {
      file,
      document: world.files.document(file.hash) ?? null,
      readable: true,
      reading: reading.get(file.hash) ?? null,
    }
  }
  const read = readBytes(bytes, name, file.mime)
  const document =
    read.kind === 'kept'
      ? null
      : world.files.addDocument(file.hash, name, read.kind, read.chunks, ctx)
  return { file, document, readable: read.kind !== 'kept', reading: null }
}

// Whether a PDF is being read now.
export function stillBeingRead(hash: string): boolean {
  return reading.has(hash)
}

// For journeys and tests: what is still being read.
export function stillReading(): Promise<void> {
  return Promise.all([...reading.values()]).then(() => undefined)
}

// Waits while a PDF is being read, for as long as config says: whoever asked for it needs its words.
export async function onceRead(hash: string): Promise<void> {
  const r = reading.get(hash)
  if (!r) return
  let timer: ReturnType<typeof setTimeout> | undefined
  const enough = new Promise<void>((done) => {
    timer = setTimeout(done, config.limits().document_wait_ms)
  })
  await Promise.race([r, enough])
  clearTimeout(timer)
}

// A picture as an agent may look at it (a sketch of a screen, a photo of a form): none for another
// kind of file, or one too big for the model to take.
const PICTURES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
export function pictureOf(world: World, f: FileOut): { data: string; mimeType: string } | null {
  if (!PICTURES.has(f.mime) || f.size > config.limits().picture_look_bytes) return null
  return { data: world.files.bytes(f.hash).toString('base64'), mimeType: f.mime }
}

export function readDocument(world: World, hash: string, offset: number) {
  const f = world.files.file(hash) as FileOut
  const doc = world.files.document(hash)
  if (!doc)
    return reading.has(hash)
      ? {
          file: f.name,
          readable: true,
          words: 'Still being read: a PDF takes a minute or two the first time.',
        }
      : { file: f.name, readable: false, words: 'This kind of file is kept but not read yet.' }
  const page = config.limits().document_page_chunks
  const all = world.files.chunks(doc.id)
  return {
    file: f.name,
    kind: doc.kind,
    total: all.length,
    offset,
    pieces: all.slice(offset, offset + page).map((c) => ({ place: c.position, words: c.words })),
  }
}

function toValue(words: string, kind: string): unknown {
  if (kind === 'number') {
    const n = Number(words.replace(/[,\s]/g, ''))
    return Number.isFinite(n) ? n : words
  }
  return words
}

type SheetCell = { words: string; cell: string }

// A sheet file's cells by row then column letter, the chosen sheet (or the first), and every
// sheet's name.
function readSheet(world: World, hash: string, sheet: string | null) {
  const doc = world.files.document(hash)
  if (doc?.kind !== 'sheet') throw new Refused('Only a sheet can be imported into a table.')
  const all = world.files.chunks(doc.id).filter((c) => c.position.sheet)
  const chunks = all.filter((c) => !sheet || c.position.sheet === sheet)
  if (!chunks.length)
    throw new Refused(sheet ? `There is no sheet called ${sheet}.` : 'The sheet is empty.')
  const sheetName = sheet ?? (chunks[0]?.position.sheet as string)
  const rows = new Map<number, Map<string, SheetCell>>()
  for (const c of chunks) {
    if (c.position.sheet !== sheetName) continue
    const col = (c.position.cell as string).replace(/\d+$/, '')
    const row = c.position.row as number
    if (!rows.has(row)) rows.set(row, new Map())
    rows.get(row)?.set(col, { words: c.words, cell: c.position.cell as string })
  }
  const order = [...rows.keys()].sort((a, b) => a - b)
  const headerRow = rows.get(order[0] as number) as Map<string, SheetCell>
  const sheets = [...new Set(all.map((c) => c.position.sheet as string))]
  return { doc, sheetName, rows, order, headerRow, sheets }
}

// How many of a table's rows came from a file already: each value imported keeps its cell as its
// source, so a second import of the same file is seen before it doubles every row.
function importedBefore(world: World, table: Table, hash: string): number {
  return Number(
    one<{ n: number }>(
      world.db,
      `SELECT count(DISTINCT p.record_id) AS n FROM provenance p JOIN records r ON r.id = p.record_id
        WHERE r.table_id = ? AND json_extract(p.source, '$.file') = ?`,
      table.id,
      hash,
    )?.n ?? 0,
  )
}

// What a person maps before importing into a table: the chosen sheet's headers, the sheets there
// are, and how many of the table's rows came from this file already.
export function sheetHeaders(world: World, hash: string, sheet: string | null, table: Table) {
  const { headerRow, sheets } = readSheet(world, hash, sheet)
  return {
    headers: [...headerRow.values()].map((h) => h.words),
    sheets,
    already: importedBefore(world, table, hash),
  }
}

// A sheet's rows into a table, one import for the window and Alpha alike: the first row with
// values is the headers; every value keeps its cell as its source. Its walls are adding rows':
// a table a connection fills takes rows only from its source (rules D8), a managed module takes
// them as by hand. A file imported here before goes in again only when asked (again).
export function importRows(
  world: World,
  hash: string,
  table: Table,
  columns: Record<string, string>,
  sheet: string | null,
  ctx: RecordCtx,
  again = false,
): { added: number; words: string } {
  if (table.mirror)
    throw new Refused(
      `${table.name} is a mirror of ${table.mirror}: its rows come from ${table.mirror}, so none is imported in Alpha.`,
    )
  for (const field of Object.values(columns)) findField(table, field)
  const { doc, sheetName, rows, order, headerRow } = readSheet(world, hash, sheet)
  const before = importedBefore(world, table, hash)
  if (before && !again)
    throw new Refused(
      `${before} row${before === 1 ? '' : 's'} of ${table.name} came from ${doc.title} already: importing it again adds every row again. Say again to do it anyway.`,
    )
  const colOf = new Map<string, string>()
  for (const [col, h] of headerRow) colOf.set(h.words.toLowerCase(), col)
  const missing = Object.keys(columns).filter((h) => !colOf.has(h.toLowerCase()))
  if (missing.length)
    throw new Refused(
      `The sheet has no column ${missing.join(', ')}; its headers are ${[...headerRow.values()].map((h) => h.words).join(', ')}.`,
    )
  const out: {
    values: Record<string, unknown>
    provenance: ProvenanceInput
    per_field: Record<string, ProvenanceInput>
  }[] = []
  const skipped: string[] = []
  for (const r of order.slice(1)) {
    const cells = rows.get(r) as Map<string, SheetCell>
    const values: Record<string, unknown> = {}
    const perField: Record<string, ProvenanceInput> = {}
    let bad: string | null = null
    for (const [header, fieldName] of Object.entries(columns)) {
      const cell = cells.get(colOf.get(header.toLowerCase()) as string)
      if (!cell) continue
      const field = table.fields.find(
        (f) => f.name.toLowerCase() === fieldName.toLowerCase() || f.slug === fieldName,
      ) as Table['fields'][number]
      const value = toValue(cell.words, field.kind)
      try {
        values[field.name] = checkValue(field.kind, field.name, value, field.choices)
      } catch (err) {
        bad = `row ${r}: ${(err as Error).message}`
        break
      }
      perField[field.name] = {
        kind: 'looked_up',
        source: { file: hash, sheet: sheetName, cell: cell.cell },
      }
    }
    if (bad) skipped.push(bad)
    else if (Object.keys(values).length)
      out.push({
        values,
        provenance: { kind: 'looked_up', source: { file: hash } },
        per_field: perField,
      })
  }
  const ids = out.length ? world.records.add(table.id, out, ctx) : []
  return {
    added: ids.length,
    words: `Imported ${ids.length} row${ids.length === 1 ? '' : 's'} into ${table.name} from ${doc.title}${
      skipped.length ? `; skipped ${skipped.length}: ${skipped.slice(0, 5).join('; ')}` : ''
    }.`,
  }
}
