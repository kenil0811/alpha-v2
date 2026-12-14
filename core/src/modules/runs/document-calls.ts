// A script's documents (the kit API): those filed in the world, one's cells or lines, one put on a
// row, one read by the model into the values the script names, and a PDF made from LaTeX and put on
// a row (Kenil's job search, 13 Dec: a resume for each job).
import { pagesOf, pdfOfLatex } from '../../files/latex.ts'
import { type Ask, inReadingOrder, type ReadSpec, readInto } from '../../files/reading.ts'
import type { Actor } from '../../world/journal.ts'
import { Refused } from '../../world/kinds.ts'
import type { Table, WriteCtx } from '../../world/shape/index.ts'
import type { AutomationRunner } from './runner.ts'
import type { RunPlace } from './types.ts'

export function documentCalls({
  runner,
  module,
  runId,
  actor,
  ctx,
  looking,
  spending,
  writable,
  tableOf,
  within,
}: {
  runner: AutomationRunner
  module: RunPlace
  runId: string
  actor: Actor
  ctx: WriteCtx
  looking: (what: string) => void
  spending: (ask: Ask) => Ask
  writable: (t: Table) => Table
  tableOf: (name: unknown) => Table
  within: () => string[]
}) {
  // a row of the module's own tables, by the table's name and its id
  const rowOf = (table: unknown, row: unknown): string => {
    const t = writable(tableOf(table))
    if (!within().includes(t.module.id))
      throw new Refused(`${t.name} is not one of ${module.name}'s tables.`)
    const rec = runner.world.records.get(String(row))
    if (rec?.table.id !== t.id) throw new Refused(`${t.name} has no row ${String(row)}.`)
    return rec.record.id
  }
  return {
    // the documents filed in the world, each with the rows it sits on, and one's cells or
    // lines with their places
    'documents.list': async () =>
      runner.world.files.documents().map((d) => ({
        file: d.fileHash,
        name: runner.world.files.file(d.fileHash)?.name ?? d.title,
        title: d.title,
        kind: d.kind,
        pieces: d.chunks,
        rows: runner.world.rowsOfFile(d.fileHash).map((r) => ({
          table: runner.world.shape.table(r.table)?.name ?? r.table,
          row: r.record,
          kind: r.kind,
        })),
      })),
    // a filed document put on a row of the module's own tables (the deal it is about)
    'documents.place': async (p: Record<string, unknown>) => {
      const row = rowOf(p.table, p.row)
      const placed = runner.world.placeFile(
        String(p.file),
        row,
        p.kind ? String(p.kind) : null,
        ctx,
      )
      runner.notify()
      return { file: placed.file.hash, row: placed.record, kind: placed.kind }
    },
    // the model reads a document into the values the script names, each with the place it
    // was read from; what is not found where it is cited comes back as not given
    'documents.extract': async (p: Record<string, unknown>) => {
      looking('ask the model to read a document')
      const d = runner.world.files.document(String(p.file))
      if (!d) throw new Refused('That document is not filed, or not read yet.')
      const chunks = runner.world.files.chunks(d.id)
      const pieces = d.kind === 'pdf' ? inReadingOrder(chunks) : chunks
      const name = runner.world.files.file(d.fileHash)?.name ?? d.title
      const out = await readInto(p.spec as ReadSpec, pieces, spending(runner.ask))
      runner.tokens.set(runId, (runner.tokens.get(runId) ?? 0) + out.tokens)
      const found =
        Object.values(out.values).filter(Boolean).length +
        Object.values(out.lists).reduce((n, l) => n + l.length, 0)
      runner.world.line({
        actor,
        kind: 'run_step',
        words: `Read ${name}: ${found} found${out.dropped.length ? `; ${out.dropped.length} left out, not found where cited` : ''}.`,
        data: { file: d.fileHash, dropped: out.dropped, tokens: out.tokens },
        run: runId,
        module: module.id,
      })
      runner.notify()
      return { values: out.values, lists: out.lists, dropped: out.dropped }
    },
    'documents.read': async (p: Record<string, unknown>) => {
      const d = runner.world.files.document(String(p.file))
      if (!d) throw new Refused('That document is not filed, or not read yet.')
      return runner.world.files.chunks(d.id).map((c) => ({ ...c.position, words: c.words }))
    },
    // a PDF from one whole LaTeX text, filed and put on a row as the kind given; the one of that kind
    // a workflow made for the row before it comes off, whichever it was, so the row holds one
    'documents.make': async (p: Record<string, unknown>) => {
      looking('make a document')
      const row = rowOf(p.table, p.row)
      const name = `${
        String(p.name ?? '')
          .trim()
          .replace(/\.(pdf|tex)$/i, '') || 'Document'
      }.pdf`
      const kind = p.kind ? String(p.kind) : null
      const made = await pdfOfLatex(String(p.latex ?? ''), runner.world.paths.envs)
      const { file } = runner.world.files.take(made.bytes, name, 'application/pdf', ctx)
      const was = runner.world
        .rowFiles(row)
        .filter(
          (f) => f.kind === kind && f.file.hash !== file.hash && /^automation\b/.test(f.placedBy),
        )
      runner.world.placeFile(file.hash, row, kind, ctx)
      for (const f of was) runner.world.unplaceFile(f.file.hash, row, ctx)
      runner.notify()
      return {
        file: file.hash,
        name: file.name,
        missing: made.missing,
        // how many it came to, so what made it can say when it runs over
        pages: pagesOf(made.bytes),
      }
    },
  }
}
