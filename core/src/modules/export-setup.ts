// What Include my setup adds to an exported module (the 8 Dec plan, call 5): its setup rows as the
// kit's setup.yaml, by table, a line of a table written as text with its reading; and its own lines,
// Never, Ask first and How to work, as rules.yaml beside its module.yaml, an agent it carries with
// its own beside that agent. Only what a kit can carry goes: never a May (the firm's own to give,
// rules.yaml in the kit format), a line switched off, one for one person or one automation, nor a
// value that points at a row or a person here, which the other Alpha does not have.
import { KIT_DOES } from '@alpha/kit-sdk'
import type { Module } from '../world/shape/index.ts'
import { type Reading, type TextSpec, textSpecOf } from '../world/text.ts'
import type { World } from '../world/world.ts'

// The kinds of value that mean nothing on another Alpha: a row, a person, a filed document, a sum
// of rows.
const HERE_ONLY = new Set(['relation', 'person', 'file', 'summary'])

export interface SetupOut {
  setup: Record<string, Record<string, unknown>[]> // setup.yaml: rows by table name
  rows: number
}

// A key as a kit's lines and setup rows take it: lower case, digits and dashes.
const kitKey = (k: string) =>
  k
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'line'

// A line's reading as the kit's own values for it, in the fields its table names.
function readingValues(spec: TextSpec, r: Reading | null): Record<string, unknown> {
  if (!r) return {}
  if (spec.sets) return { [spec.sets.term]: r.field, [spec.sets.value]: r.value }
  if (!spec.field || !spec.test || !spec.value) return {}
  return { [spec.field]: r.field, [spec.test]: r.test, [spec.value]: r.value }
}

// The module's setup rows, by table: every row of a setup table as it is now, by its key.
export function setupRows(world: World, m: Module): SetupOut {
  const setup: SetupOut['setup'] = {}
  let rows = 0
  for (const t of world.shape.tables(m.id)) {
    if (!t.setup) continue
    const spec = textSpecOf(t)
    const out: Record<string, unknown>[] = []
    if (spec)
      for (const l of world.text.list(t.id))
        out.push({
          key: kitKey(l.key.startsWith(`${t.id}:`) ? l.key.slice(t.id.length + 1) : l.key),
          line: l.words,
          under: l.under,
          values: readingValues(spec, l.reading),
        })
    else {
      const keys = world.records.itemKeys(t.id)
      for (const r of world.records.list(t.id)) {
        if (r.goneAt) continue
        const values: Record<string, unknown> = {}
        for (const f of t.fields) {
          const v = r.values[f.slug]
          if (HERE_ONLY.has(f.kind) || v === null || v === undefined || v === '') continue
          values[f.name] = v
        }
        if (!Object.keys(values).length) continue
        const key = keys.get(r.id)
        out.push({ key: kitKey(key?.replace(/^setup:/, '') ?? r.id), values })
      }
    }
    if (!out.length) continue
    setup[t.name] = out
    rows += out.length
  }
  return { setup, rows }
}

export interface LinesOut {
  boundaries: Record<string, unknown>[]
  how: { key: string; words: string }[]
}

export const lineCount = (l: LinesOut) => l.boundaries.length + l.how.length

// A kit's own line keeps its key (an agent's without the agents/<key>: its install put before it);
// the firm's own takes its id.
const lineKey = (kit: { key: string } | null, id: string) =>
  kitKey(kit ? kit.key.replace(/^agents\/[^:]+:/, '') : id)

// The module's own lines, or one of its agents' own (agent), as a kit's rules.yaml holds them:
// switched on, for everyone in that place, and only what the kit format can say of the module's
// own tables and fields.
export function linesOf(world: World, m: Module, agent: string | null): LinesOut {
  const tables = world.shape.tables(m.id)
  const fieldsIn = (among: typeof tables) => among.flatMap((t) => t.fields)
  const boundaries: Record<string, unknown>[] = []
  for (const r of world.rules.list()) {
    const place = agent ? r.agent === agent && !r.module : r.module === m.id && !r.agent
    if (!place || r.user || r.automation || r.offAt || r.side === 'may' || r.covers.always) continue
    if (r.kind !== 'approved' && !r.kit) continue // a line Alpha only noticed is not the firm's yet
    const does = r.covers.does.filter((d) => (KIT_DOES as readonly string[]).includes(d))
    if (!does.length || does.length !== r.covers.does.length) continue
    const named = (r.covers.tables ?? []).map((id) => tables.find((t) => t.id === id))
    if (named.some((t) => !t)) continue // another module's table: not the kit's to name
    const among = named.length ? (named as typeof tables) : tables
    const fields = (r.covers.fields ?? []).map((id) => fieldsIn(tables).find((f) => f.id === id))
    // a field the install finds by its name, once among the tables the line names
    if (fields.some((f) => !f || fieldsIn(among).filter((x) => x.name === f.name).length !== 1))
      continue
    const c = r.covers
    boundaries.push({
      key: lineKey(r.kit, r.id),
      side: r.side,
      does,
      ...(c.through?.length ? { through: c.through } : {}),
      ...(c.to?.inside?.length ? { to_inside: c.to.inside } : {}),
      ...(c.to?.outside?.length ? { to_outside: c.to.outside } : {}),
      ...(c.to?.addresses?.length ? { to: c.to.addresses } : {}),
      ...(c.sites?.length ? { sites: c.sites } : {}),
      ...(named.length ? { tables: named.map((t) => t?.name) } : {}),
      ...(fields.length ? { fields: fields.map((f) => f?.name) } : {}),
      ...(c.onItsOwn ? { on_its_own: true } : {}),
    })
  }
  const how = world.how
    .list(agent ? { agent } : { module: m.id })
    .filter((l) => !l.offAt)
    .map((l) => ({ key: lineKey(l.kit, l.id), words: l.words.trim() }))
  return { boundaries, how }
}
