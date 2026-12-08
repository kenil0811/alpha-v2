// A file made from a conversation (Export, files step 3), made in code beside the conversation:
// each sheet read from its source and written straight into the file, so the rows never pass
// through the model and none is cut (call 15); Excel with an About sheet first, CSV when asked or
// past Excel's limits, Word or a PDF of something the agent wrote, several files as one zip (call
// 17). It is kept for the person who asked alone (rules F1), and said in Logs: who, what, how many
// rows, never what is in it (call 22). Retry makes it again in code, with no model (call 19).
import { readFileSync, realpathSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import {
  bookBytes,
  csvBytes,
  EXCEL_CELL,
  EXCEL_ROWS,
  type SheetOut,
  zipBytes,
} from '@alpha/connector-files'
import type { ConnectorService } from '../connectors/service.ts'
import type { Actor } from '../world/journal.ts'
import { Refused } from '../world/kinds.ts'
import type { World } from '../world/world.ts'
import { rowsOf, tabulate } from './sheets.ts'
import {
  endMade,
  type FileSpec,
  type Made,
  type MadeSpec,
  made,
  madeProgress,
  type Progress,
  type SheetDone,
  type SheetSpec,
  startMade,
  stoppedMakings,
} from './store.ts'
import { tablesPdf, tablesWord } from './tables.ts'
import { pdfOf, wordOf } from './written.ts'

const MIME: Record<string, string> = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv',
  zip: 'application/zip',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pdf: 'application/pdf',
  md: 'text/markdown',
  txt: 'text/plain',
  png: 'image/png',
  svg: 'image/svg+xml',
  html: 'text/html',
}
const mimeOf = (name: string) =>
  MIME[name.split('.').pop()?.toLowerCase() ?? ''] ?? 'application/octet-stream'

const n = (x: number) => x.toLocaleString('en-GB')
const WROTE = 'what the agent wrote'
const plural = (x: number, one: string, many = `${one}s`) => `${n(x)} ${x === 1 ? one : many}`

// A source's rows as a list: a list as it is, an object's own list (a page of items, a report's
// rows), found too inside the one object it is wrapped in ({ QueryResponse: { Invoice: [...] } }),
// or the one.
function asRows(v: unknown): unknown[] {
  if (Array.isArray(v)) return v
  return listIn(v, 0) ?? (v === null || v === undefined ? [] : [v])
}

function listIn(v: unknown, depth: number): unknown[] | null {
  if (!v || typeof v !== 'object' || depth > 2) return null
  const values = Object.values(v as Record<string, unknown>)
  const lists = values.filter(Array.isArray)
  if (lists.length === 1) return lists[0] as unknown[]
  const inner = values.filter((x) => x && typeof x === 'object')
  return !lists.length && inner.length === 1 ? listIn(inner[0], depth + 1) : null
}

interface Out {
  name: string
  bytes: Uint8Array
}

// What the agent is handed when a making ends: the making, and each sheet's first few rows under
// its header, so it can say what is in the file without carrying the rest (call 15).
export interface MadeOut {
  made: Made
  first: { sheet: string; header: string[]; rows: unknown[][] }[]
}

const FIRST = 3

export class Maker {
  // a making moved on: its person's windows fetch its line again
  onChange: ((id: string, user: string) => void) | null = null
  private world: World
  private connectors: ConnectorService | undefined
  private browsers: string | undefined
  private running = new Map<string, Promise<MadeOut>>()

  constructor(world: World, connectors?: ConnectorService, browsers?: string) {
    this.world = world
    this.connectors = connectors
    this.browsers = browsers
    // a making cut short when Alpha last stopped says so, with Retry
    stoppedMakings(world.db)
  }

  // Started at once; what it makes comes when it is done.
  start(
    m: { madeFor: string; agent: string | null; turn: string | null; name: string; spec: MadeSpec },
    againOf: string | null = null,
  ): { made: Made; done: Promise<MadeOut> } {
    const started = startMade(this.world.db, m, againOf)
    this.world.line({
      actor: this.actor(m.agent),
      kind: 'exporting',
      words: `Making ${m.name} for ${this.personName(m.madeFor)}.`,
      data: { made: started.id, ...(againOf ? { again_of: againOf } : {}) },
      user: m.madeFor,
      turn: m.turn,
    })
    const done = this.make(started).finally(() => this.running.delete(started.id))
    this.running.set(started.id, done)
    return { made: started, done }
  }

  // Made again from what it read, in code: the person's Retry.
  retry(id: string, user: string): Made {
    const m = made(this.world.db, id)
    if (!m || m.madeFor !== user) throw new Refused('That file is not there.')
    if (m.state === 'making') throw new Refused('It is still being made.')
    return this.start(
      { madeFor: m.madeFor, agent: m.agent, turn: m.turn, name: m.name, spec: m.spec },
      m.id,
    ).made
  }

  // The makings under way now, waited for (tests, a core that stops).
  async idle(): Promise<void> {
    await Promise.allSettled([...this.running.values()])
  }

  private actor(agent: string | null): Actor {
    return agent ? { kind: 'alpha', id: agent } : { kind: 'alpha' }
  }

  private personName(id: string): string {
    return this.world.user(id)?.name ?? 'someone'
  }

  private async make(m: Made): Promise<MadeOut> {
    const first: MadeOut['first'] = []
    const progress: Progress = { ...m.progress }
    const moved = () => {
      madeProgress(this.world.db, m.id, progress)
      this.onChange?.(m.id, m.madeFor)
    }
    const sheets: SheetDone[] = []
    const outs: Out[] = []
    try {
      for (const f of m.spec.files) {
        if (f.sheets?.length)
          outs.push(...(await this.sheetsFile(m, f, sheets, progress, moved, first)))
        else {
          progress.now = f.name
          moved()
          try {
            outs.push(await this.writtenFile(m, f))
            sheets.push({ name: f.name, file: '', from: WROTE, rows: 0, problem: null })
          } catch (err) {
            sheets.push({ name: f.name, file: '', from: WROTE, rows: 0, problem: why(err) })
          }
          progress.done++
          progress.now = null
          moved()
        }
      }
      const missing = sheets.filter((s) => s.problem)
      if (!outs.length) {
        endMade(this.world.db, m.id, {
          state: 'failed',
          sheets,
          fileHash: null,
          problem: `Nothing could be read: ${missing.map((s) => `${s.name} (${s.problem})`).join('; ')}`,
        })
        return { made: this.ended(m.id), first }
      }
      const one = outs.length === 1 ? (outs[0] as Out) : null
      const kept: Out = one ?? {
        name: `${m.spec.zip?.trim() || m.name}.zip`,
        bytes: zipBytes(outs),
      }
      if (one) for (const s of sheets) s.file ||= one.name
      const ctx = { actor: this.actor(m.agent), user: m.madeFor, turn: m.turn }
      const { file } = this.world.files.take(
        kept.bytes,
        kept.name,
        mimeOf(kept.name),
        ctx,
        m.madeFor,
      )
      endMade(this.world.db, m.id, { state: 'made', sheets, fileHash: file.hash, problem: null })
      this.world.line({
        actor: ctx.actor,
        kind: 'exported',
        words: this.saidInLogs(m, sheets, kept.name),
        data: {
          made: m.id,
          file: file.hash,
          rows: sheets.reduce((x, s) => x + s.rows, 0),
          sheets: sheets.length,
          ...(missing.length ? { missing: missing.map((s) => s.name) } : {}),
        },
        user: m.madeFor,
        turn: m.turn,
      })
    } catch (err) {
      endMade(this.world.db, m.id, { state: 'failed', sheets, fileHash: null, problem: why(err) })
    }
    return { made: this.ended(m.id), first }
  }

  // The Logs line: who, what and how many rows, never what is in it (call 22).
  private saidInLogs(m: Made, sheets: SheetDone[], file: string): string {
    const who = this.personName(m.madeFor)
    const read = sheets.filter((s) => !s.problem && s.from !== WROTE)
    const rows = read.reduce((x, s) => x + s.rows, 0)
    const missing = sheets.filter((s) => s.problem).map((s) => s.name)
    const from = [...new Set(read.map((s) => s.from.split(':')[0]))].join(', ')
    const what = read.length
      ? `Exported ${plural(read.length, 'sheet')} from ${from} for ${who}: ${plural(rows, 'row')}, as ${file}`
      : `Exported ${file} for ${who}, from what an agent wrote`
    return `${what}${missing.length ? `; not read: ${missing.join(', ')}` : ''}.`
  }

  private ended(id: string): Made {
    const m = made(this.world.db, id) as Made
    this.onChange?.(m.id, m.madeFor)
    return m
  }

  // One file's sheets, each read from its source and written straight in: a workbook with its
  // About sheet first (each sheet past Excel's limits a CSV beside it), or CSVs.
  private async sheetsFile(
    m: Made,
    f: FileSpec,
    done: SheetDone[],
    progress: Progress,
    moved: () => void,
    first: MadeOut['first'],
  ): Promise<Out[]> {
    const written: { sheet: SheetOut; spec: SheetSpec }[] = []
    const mine: SheetDone[] = []
    for (const s of f.sheets ?? []) {
      progress.now = s.name
      moved()
      const from = this.fromWords(s)
      try {
        const tabs = tabulate(s.name, asRows(await this.read(s, m.madeFor)))
        for (const t of tabs) {
          written.push({ sheet: t, spec: s })
          first.push({ sheet: t.name, header: t.header, rows: t.rows.slice(0, FIRST) })
          mine.push({ name: t.name, file: '', from, rows: t.rows.length, problem: null })
        }
        progress.rows += rowsOf(tabs)
      } catch (err) {
        mine.push({ name: s.name, file: '', from, rows: 0, problem: why(err) })
      }
      progress.done++
      progress.now = null
      moved()
    }
    const about = this.about(m, f, mine)
    const outs: Out[] = []
    const csvName = (sheet: string) => `${f.name} - ${sheet.replace(/[\\/:*?"<>|]/g, ' ')}.csv`
    const tooBig = (s: SheetOut) =>
      s.rows.length + 1 > EXCEL_ROWS ||
      s.rows.some((r) => r.some((c) => typeof c === 'string' && c.length > EXCEL_CELL))
    if (f.as === 'csv') {
      const lone = written.length === 1 && !mine.some((s) => s.problem)
      for (const w of written) {
        const name = lone ? `${f.name}.csv` : csvName(w.sheet.name)
        outs.push({ name, bytes: csvBytes(w.sheet) })
        for (const d of mine) if (d.name === w.sheet.name) d.file = name
      }
      if (!lone && written.length)
        outs.unshift({ name: `${f.name} - About.csv`, bytes: csvBytes(about) })
    } else if (f.as === 'docx' || f.as === 'pdf') {
      // a document of tables: the About first, then each sheet
      const name = `${f.name}.${f.as}`
      const all = [about, ...written.map((w) => w.sheet)]
      if (f.as === 'docx') outs.push({ name, bytes: await tablesWord(all, f.name) })
      else if (!this.browsers) throw new Refused('Alpha has no browser here to print with.')
      else outs.push({ name, bytes: await tablesPdf(all, f.name, this.browsers) })
      for (const d of mine) if (!d.problem) d.file = name
    } else {
      const fits = written.filter((w) => !tooBig(w.sheet))
      const book = `${f.name}.xlsx`
      if (fits.length || !written.length)
        outs.push({ name: book, bytes: bookBytes([about, ...fits.map((w) => w.sheet)]) })
      for (const w of written) {
        const big = tooBig(w.sheet)
        const name = big ? csvName(w.sheet.name) : book
        if (big) outs.push({ name, bytes: csvBytes(w.sheet) })
        for (const d of mine) if (d.name === w.sheet.name) d.file = name
      }
    }
    done.push(...mine)
    return outs
  }

  // The About sheet: what was read, from where, when, for whom, the rows on each sheet, and what
  // could not be read.
  private about(m: Made, f: FileSpec, sheets: SheetDone[]): SheetOut {
    // a date style takes no zone's name: the day, then the time with its zone ("21:58 GMT")
    const at = new Date()
    const when = `${new Intl.DateTimeFormat('en-GB', { dateStyle: 'long' }).format(at)}, ${new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }).format(at)}`
    const missing = sheets.filter((s) => s.problem)
    return {
      name: 'About',
      header: [],
      rows: [
        ['What', f.name],
        ['Made for', this.personName(m.madeFor)],
        ['Made on', when],
        ['Asked', m.spec.asked],
        [],
        ['Sheet', 'From', 'Rows', 'Not read'],
        ...sheets.map((s) => [s.name, s.from, s.rows, s.problem ?? '']),
        ...(missing.length
          ? [[], ['Could not be read', missing.map((s) => s.name).join(', ')]]
          : []),
      ],
    }
  }

  private fromWords(s: SheetSpec): string {
    if (s.query) return 'Alpha’s tables: a query'
    const conn = s.connection ? this.world.connections.get(s.connection) : undefined
    const title = conn
      ? (this.connectors?.find(conn.connector)?.manifest.title ?? conn.connector)
      : 'A connection'
    const input = s.input && Object.keys(s.input).length ? ` ${JSON.stringify(s.input)}` : ''
    return `${title} (${conn?.account ?? 'gone'}): ${s.read ?? ''}${input}`
  }

  // A sheet's rows from its source: a connection's read, through the door a module's script reads
  // through (only a read, as its person, the never-use list as a read lands), or a query on Alpha's
  // own tables, every page of it.
  private async read(s: SheetSpec, user: string): Promise<unknown> {
    if (s.query) {
      const rows: Record<string, unknown>[] = []
      for (let at = 0; ; ) {
        const page = this.world.sql.query(s.query, at)
        rows.push(...page.rows)
        at += page.rows.length
        if (!page.rows.length || at >= page.total) return rows
      }
    }
    if (!this.connectors) throw new Refused('Connections are not set up in this Alpha.')
    if (!s.connection || !s.read) throw new Refused('A sheet reads a connection or a query.')
    return this.connectors.readThrough(s.connection, s.read, s.input ?? {}, user)
  }

  // A file the agent wrote in its own folder: as it is, or its Markdown made into Word or a PDF.
  private async writtenFile(m: Made, f: FileSpec): Promise<Out> {
    if (!f.from) throw new Refused('Nothing to make it from.')
    const desk = realpathSync(this.world.deskDir(m.madeFor, m.agent ?? undefined))
    let path: string
    try {
      path = realpathSync(resolve(desk, f.from))
    } catch {
      throw new Refused(`There is no file ${f.from} in the agent’s own folder.`)
    }
    if (!path.startsWith(`${desk}/`))
      throw new Refused('A file to hand over comes from the agent’s own folder only.')
    const bytes = readFileSync(path)
    if (f.as === 'docx')
      return { name: `${f.name}.docx`, bytes: await wordOf(bytes.toString('utf8'), f.name) }
    if (f.as === 'pdf') {
      if (!this.browsers) throw new Refused('Alpha has no browser here to print with.')
      return {
        name: `${f.name}.pdf`,
        bytes: await pdfOf(bytes.toString('utf8'), f.name, this.browsers),
      }
    }
    const end = basename(path).includes('.')
      ? basename(path).slice(basename(path).lastIndexOf('.'))
      : ''
    return { name: `${f.name}${f.name.endsWith(end) ? '' : end}`, bytes: new Uint8Array(bytes) }
  }
}

const why = (err: unknown) => (err instanceof Error ? err.message : String(err))
