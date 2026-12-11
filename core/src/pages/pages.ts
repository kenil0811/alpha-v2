// Pages: files in a module's pages/ folder, drawn in a sandboxed frame with Alpha's
// blocks (frame/kit.js) and look (frame/kit.css). A page reads its own module's tables, never
// writes, and reaches nothing outside its frame but the window. The core prints the same page,
// with the same data, to a PDF, or to a picture for a look.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { renderPage } from '@alpha/connector-sdk'
import { Refused } from '../world/kinds.ts'
import type { Module, Table } from '../world/shape/index.ts'
import { type Choice, currentOf, shownValues, versionOf } from '../world/tabs/results.ts'
import { tabsOn } from '../world/tabs/store.ts'
import type { World } from '../world/world.ts'
import { componentsOf } from './components.ts'

export interface PageInfo {
  name: string // the file's name without .html
  title: string // its <title>
  front: boolean // <meta name="alpha-front">: the page the module opens on
  // <meta name="alpha-record" content="Clients">: drawn for one record of that table, on its
  // page; the table as the page names it here, its id once listed (pagesFor)
  record: string | null
}
// <meta name="alpha-print" content="landscape">: a wide page prints across the paper

// Nothing leaves the frame: no requests, no frames inside it, no forms; fonts and pictures only
// as data the page carries.
const CSP =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:"

const FRAME = join(import.meta.dirname, 'frame')
const asset = (name: string) => readFileSync(join(FRAME, name), 'utf8')

const NAME = /^[A-Za-z0-9_-]+$/

function fileOf(module: Module, name: string): string {
  const file = join(module.dir, 'pages', `${name}.html`)
  if (!NAME.test(name) || !existsSync(file))
    throw new Refused(`${module.name} has no page called ${name}.`)
  return readFileSync(file, 'utf8')
}

// A page's file as it is now: what a saved version keeps, to be drawn as it was after any update
export const pageFile = (module: Module, name: string): string => fileOf(module, name)

// (a build's draft is read the same way: all it needs is the folder)
export function pagesOf(module: Pick<Module, 'dir'>): PageInfo[] {
  const dir = join(module.dir, 'pages')
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((f) => f.endsWith('.html') && NAME.test(f.slice(0, -5)))
    .sort()
    .map((f) => {
      const html = readFileSync(join(dir, f), 'utf8')
      const name = f.slice(0, -5)
      return {
        name,
        title: /<title>([^<]*)<\/title>/i.exec(html)?.[1]?.trim() || name,
        front: /<meta\s+name=["']alpha-front["']/i.test(html),
        record:
          /<meta\s+name=["']alpha-record["']\s+content=["']([^"']+)["']/i.exec(html)?.[1] ?? null,
      }
    })
    .sort((a, b) => Number(b.front) - Number(a.front))
}

// A module's table by its lasting key or its name, as a page names it (rules M5).
function tableNamed(world: World, module: Module, wanted: string) {
  const tables = world.shape.tables(module.id)
  const w = wanted.toLowerCase()
  return (
    tables.find((t) => t.key?.toLowerCase() === w) ?? tables.find((t) => t.name.toLowerCase() === w)
  )
}

// A module's pages as the window lists them: a record's page names its table by id.
export function pagesFor(world: World, module: Module): PageInfo[] {
  // a page one of the module's tabs draws is drawn for that tab's rows, never a tab of the module
  const tabTable = (name: string) =>
    (
      world.db
        .prepare('SELECT table_id FROM tabs WHERE module_id = ? AND page = ? ORDER BY place')
        .get(module.id, name) as { table_id: string } | undefined
    )?.table_id ?? null
  return pagesOf(module).map((p) => ({
    ...p,
    record: p.record ? (tableNamed(world, module, p.record)?.id ?? null) : tabTable(p.name),
  }))
}

// The record a page is drawn for: one row of the table it names, or a row one of the module's tabs
// shows on, drawn by this page (tabs on every row), else refused.
export function pageRecord(world: World, module: Module, name: string, row: string): string {
  const page = pagesFor(world, module).find((p) => p.name === name)
  const table = world.records.tableOf(row)?.id
  // a page a tab draws, only for a row that tab shows on; a record page, for any row of its table
  const byTab = world.db
    .prepare('SELECT 1 FROM tabs WHERE module_id = ? AND page = ?')
    .get(module.id, name)
  const ok = byTab
    ? tabsOn(world, row).some((t) => t.module.id === module.id && t.page === name)
    : page?.record === table
  if (!table || !ok) throw new Refused(`${page?.title ?? name} is not drawn for that row.`)
  return row
}

// The row a page is looked at on, before the person sees it: the one asked (by id or by its name),
// else the first row it can be drawn for (one its tab shows on); none for a page of the module's own.
export function previewRow(
  world: World,
  module: Module,
  name: string,
  asked?: string,
  prefer: (id: string) => boolean = () => true, // a row whose tab is made already, first
): string | null {
  const table = pagesFor(world, module).find((p) => p.name === name)?.record
  if (!table) return null
  const t = world.shape.table(table)
  const rows = world.records.list(table)
  const fits = (id: string) => {
    try {
      return !!pageRecord(world, module, name, id)
    } catch {
      return false
    }
  }
  if (asked) {
    const named = rows.find((r) => r.id === asked || (t && world.rowName(t, r.values) === asked))
    if (!named || !fits(named.id))
      throw new Refused(`${name} is not drawn for ${asked}: pick a row it shows on.`)
    return named.id
  }
  const first = rows.find((r) => fits(r.id) && prefer(r.id)) ?? rows.find((r) => fits(r.id))
  if (!first)
    throw new Refused(`${name} has no row to be drawn for yet: add one it shows on first.`)
  return first.id
}

// One row as a page drawn for it reads it (tabs on every row): its values by field name, each
// relation as the names of the rows it holds, and the rows of any table that link to it, by
// table, each with its name and values the same way. Only the row the page is drawn for.
export function oneRow(world: World, id: string) {
  const got = world.records.get(id)
  if (!got) throw new Refused('That row is not there.', 'gone')
  const named = (ids: unknown) =>
    (Array.isArray(ids) ? ids : ids ? [ids] : []).map((x) => {
      const r = world.records.get(String(x))
      return r ? world.rowName(r.table, r.record.values) || 'A row' : 'A row'
    })
  const shown = (t: Table, values: Record<string, unknown>) =>
    Object.fromEntries(
      t.fields.map((f) => {
        const v = values[f.slug]
        return [f.key ?? f.name, f.kind === 'relation' ? named(v).join(', ') : (v ?? null)]
      }),
    )
  const links: Record<string, { id: string; name: string; values: Record<string, unknown> }[]> = {}
  for (const t of world.shape.tables())
    for (const f of t.fields.filter((x) => x.kind === 'relation' && x.relatesTo === got.table.id))
      for (const rid of world.records.idsWhere(t.id, f.name, [id])) {
        const r = world.records.get(rid)
        if (!r) continue
        links[t.name] = [
          ...(links[t.name] ?? []),
          {
            id: rid,
            name: world.rowName(t, r.record.values) || 'A row',
            values: shown(t, r.record.values),
          },
        ]
      }
  return {
    id,
    table: got.table.name,
    name: world.rowName(got.table, got.record.values) || 'A row',
    values: shown(got.table, got.record.values),
    links,
  }
}

// The window's own fonts, carried inside the page, since the frame fetches nothing.
let faces: string | null = null
function fontFaces(): string {
  if (faces !== null) return faces
  const need = createRequire(import.meta.url)
  const face = (family: string, file: string) => {
    const data = readFileSync(need.resolve(file)).toString('base64')
    return `@font-face{font-family:"${family}";font-style:normal;font-display:block;font-weight:100 900;src:url(data:font/woff2;base64,${data}) format("woff2")}`
  }
  faces =
    face('Geist Variable', '@fontsource-variable/geist/files/geist-latin-wght-normal.woff2') +
    face(
      'Source Serif 4 Variable',
      '@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-normal.woff2',
    )
  return faces
}

// The whole document the frame shows: Alpha's head first (so its policy holds before any of the
// page's own words), then the page's file as it is, without its own html, head and body tags.
export function pageDocument(
  module: Module,
  name: string,
  inputs?: Record<string, string>,
  record?: string, // the row it is drawn for (pageRecord), as alpha.record
  choice?: Record<string, string>, // a made tab's choice shown (a month), for alpha.tab()
  // a saved version shown: its id for alpha.tab(), and the page it was saved with, drawn in place
  // of the page as it is now
  version?: { id: string; html: string },
  components: { name: string; code: string }[] = [], // the Alpha's custom components (components.ts)
): string {
  const inner = (version?.html ?? fileOf(module, name))
    .replace(/<!doctype[^>]*>/gi, '')
    .replace(/<\/?(html|head|body)\b[^>]*>/gi, '')
  const given =
    inputs || record
      ? `<script>${[
          inputs && `window.alphaInputs=${JSON.stringify(inputs).replace(/</g, '\\u003c')}`,
          record && `window.alphaRecord=${JSON.stringify(record).replace(/</g, '\\u003c')}`,
          choice && `window.alphaChoice=${JSON.stringify(choice).replace(/</g, '\\u003c')}`,
          version && `window.alphaVersion=${JSON.stringify(version.id).replace(/</g, '\\u003c')}`,
        ]
          .filter(Boolean)
          .join(';')}</script>`
      : ''
  return [
    '<!doctype html><html lang="en"><head><meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${CSP}">`,
    '<meta name="viewport" content="width=device-width">',
    `<style>${fontFaces()}${asset('kit.css')}</style>`,
    given,
    `<script>${asset('runtime.js')}</script>`,
    `<script>${asset('kit.js')}</script>`,
    `<script>${asset('doc.js')}</script>`,
    `<script>${asset('chart3d.js')}</script>`,
    // the Alpha's custom components, each registering one kind of block on the kit
    ...components.map((c) => `<script>${c.code.replace(/<\/script/gi, '<\\/script')}</script>`),
    `</head><body>${inner}</body></html>`,
  ].join('')
}

// What a page may ask: its module's rows, or when a field's values changed. Values come by field
// name, with the kind of each (stated, looked up, computed…); nothing here writes. A kit's page
// names its tables and fields as the kit did, by their lasting keys (rules M5).
export function pageAnswer(
  world: World,
  module: Module,
  op: string,
  args: Record<string, unknown>,
  page?: string, // the page asking, for one row it is drawn for
  me?: string, // who it is drawn for: their own unsaved edits to a tab show to them
): unknown {
  // the row a page is drawn for, and only that row (tabs on every row)
  if (op === 'row') {
    if (!page) throw new Refused('A page asks for its row only.')
    return oneRow(world, pageRecord(world, module, page, String(args.record ?? '')))
  }
  // a form on a tab: the fields of the row it is drawn for that the page names, with their kinds,
  // choices and values now; Save sets them as the person, through the window's own door (step 4)
  if (op === 'form') {
    if (!page) throw new Refused('A page asks for its own row only.')
    const record = pageRecord(world, module, page, String(args.record ?? ''))
    const got = world.records.get(record)
    if (!got) throw new Refused('That row is not there.', 'gone')
    const asked = Array.isArray(args.fields) ? args.fields.map(String) : []
    // a form that adds a row to one of the module's tables that links to this row: that table's
    // fields, empty, the link to this row set by the window when it adds (tabs on every row)
    const into =
      typeof args.adds === 'string' && args.adds ? tableNamed(world, module, args.adds) : null
    if (args.adds && !into)
      throw new Refused(`${module.name} has no table called ${String(args.adds)}.`)
    if (into && !into.fields.some((f) => f.kind === 'relation' && f.relatesTo === got.table.id))
      throw new Refused(
        `${into.name} does not link to ${got.table.name}, so it cannot add to this row.`,
      )
    const from = into ?? got.table
    return asked.map((name) => {
      const f = from.fields.find((x) => x.name === name || x.key === name)
      if (!f) throw new Refused(`${from.name} has no field ${name}.`)
      return {
        name: f.name,
        kind: f.kind,
        choices: f.choices,
        value: into ? null : (got.record.values[f.slug] ?? null),
      }
    })
  }
  // what a made tab's maker made for its row and the choice shown, as of when (step 2)
  if (op === 'tab') {
    if (!page) throw new Refused('A page asks for its own tab only.')
    const record = pageRecord(world, module, page, String(args.record ?? ''))
    const tab = tabsOn(world, record).find((t) => t.module.id === module.id && t.page === page)
    const choice = (args.choice && typeof args.choice === 'object' ? args.choice : {}) as Choice
    // a saved version shown, else the current result
    const version = typeof args.version === 'string' && args.version ? args.version : null
    const made = !tab?.id
      ? null
      : version
        ? versionOf(world.db, tab.id, record, version)
        : currentOf(world.db, tab.id, record, choice)
    // each value with its key, so a click on it opens where it came from; the person's own
    // unsaved edits in place of what they edited
    const shown = tab?.id
      ? shownValues(world.db, tab.id, record, choice, version, me ?? null)
      : null
    return made && shown ? { ...shown, asOf: made.madeAt } : null
  }
  const table = tableNamed(world, module, String(args.table ?? ''))
  if (!table) throw new Refused(`${module.name} has no table called ${String(args.table)}.`)
  const nameOf = new Map(table.fields.map((f) => [f.slug, f.key ?? f.name]))
  const rows = world.records.list(table.id)
  if (op === 'rows')
    return rows.map((r) => ({
      id: r.id,
      values: Object.fromEntries(
        Object.entries(r.values).map(([slug, v]) => [nameOf.get(slug) ?? slug, v]),
      ),
      kinds: Object.fromEntries(
        Object.entries(r.provenance).map(([slug, p]) => [nameOf.get(slug) ?? slug, p.kind]),
      ),
      at: r.createdAt,
    }))
  if (op === 'history') {
    const named = String(args.field ?? '').toLowerCase()
    const field =
      table.fields.find((f) => f.key?.toLowerCase() === named) ??
      table.fields.find((f) => f.name.toLowerCase() === named)
    if (!field) throw new Refused(`${table.name} has no field called ${String(args.field)}.`)
    // each row's values of the field, oldest first, with when each came
    return rows.map((r) => ({
      row: r.id,
      changes: world.records
        .history(r.id, field.slug)
        .reverse()
        .map((h) => ({ value: h.value, at: h.provenance?.at ?? r.createdAt })),
    }))
  }
  throw new Refused(`A page cannot ask for ${op}.`)
}

// The page printed by the core's own headless browser: a PDF to download, or a picture to look at.
export function printPage(
  world: World,
  module: Module,
  name: string,
  opts: {
    browsers: string
    inputs?: Record<string, string>
    record?: string
    choice?: Record<string, string> // a made tab's pick, printed as shown
    version?: { id: string; html: string } // a saved version, printed as it was
    me?: string // who prints it: their own unsaved edits print as they see them
    as: 'pdf' | 'png' | 'text'
  },
): Promise<Buffer> {
  // with the Alpha's components, as the window draws it: a look or a PDF of a page that uses one
  // would otherwise say it is a block the kit does not know
  const drawn = pageDocument(
    module,
    name,
    opts.inputs ?? {},
    opts.record,
    opts.choice,
    opts.version,
    componentsOf(world),
  )
  // looked at before the person sees it (a picture): its forms and buttons drawn too, never pressed
  const html =
    opts.as === 'png'
      ? drawn.replace('<head>', '<head><script>window.alphaLooking=true</script>')
      : drawn
  return renderPage(opts.browsers, html, {
    as: opts.as,
    landscape: /<meta\s+name=["']alpha-print["']\s+content=["']landscape["']/i.test(
      opts.version?.html ?? fileOf(module, name),
    ),
    ask: async (question) => {
      try {
        const q = JSON.parse(question) as { op: string; args: Record<string, unknown> }
        return JSON.stringify({
          value: pageAnswer(world, module, q.op, q.args ?? {}, name, opts.me),
        })
      } catch (err) {
        return JSON.stringify({ problem: err instanceof Error ? err.message : String(err) })
      }
    },
  })
}
