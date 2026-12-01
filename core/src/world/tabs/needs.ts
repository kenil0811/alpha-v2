// What a tab relies on, and what of it is gone (tabs on every row, step 6, call 16). A tab relies on
// what its module.yaml says (relies_on: fields, connections, components) and on every field its kept
// results were made from (each value's source), so a tab says what it lost even when its kit never
// wrote relies_on. Checked whenever the tab is looked at, and at install, update and every start,
// where one card per tab waits on Home while anything is gone, and withdraws itself once it is back.
import { componentsOf } from '../../pages/components.ts'
import { all, one } from '../db.ts'
import type { World } from '../world.ts'

interface Relies {
  fields: string[] // Table.field, by key or name
  connections: string[]
  components: string[]
}

interface TabRow {
  id: string
  module_id: string
  table_id: string
  title: string
  relies_on: string | null
}

// The fields a tab's kept results were made from: one row's field, or many rows' field, each by
// the table its row is in (two modules may name a table alike) while that row is there.
function sourcedFields(world: World, tab: string): string[] {
  const out = new Set<string>()
  for (const r of all<{ data: string }>(
    world.db,
    "SELECT data FROM tab_results WHERE tab_id = ? AND kind = 'current'",
    tab,
  )) {
    const values = (JSON.parse(r.data) as { values?: Record<string, { source?: unknown }> }).values
    for (const v of Object.values(values ?? {})) {
      const s = v.source as
        | { table?: string; row?: string; field?: string; rows?: { table: string; row: string }[] }
        | undefined
      if (!s?.field) continue
      const row = s.row ?? s.rows?.[0]?.row
      const id = row ? world.records.tableOf(row)?.id : undefined
      const table = id ? `#${id}` : (s.table ?? s.rows?.[0]?.table)
      if (table) out.add(`${table}.${s.field}`)
    }
  }
  return [...out]
}

// One thing gone, as the person reads it: "Revenue in Months, which Ledger 0.2.0 removed".
function fieldGone(world: World, ref: string, moduleId: string): string | null {
  const [tname = '', fname = ''] = ref.split('.')
  // a table by its id (a source's row said which), else by key or name, the tab's module first
  const t = tname.startsWith('#')
    ? world.shape.table(tname.slice(1))
    : (world.shape.tables(moduleId).find((x) => x.key === tname || x.name === tname) ??
      world.shape.tables().find((x) => x.key === tname) ??
      world.shape.table(tname))
  if (!t) return `${tname}, which is no longer there`
  if (t.fields.some((f) => f.key === fname || f.name === fname || f.slug === fname)) return null
  // a field its kit no longer uses is hidden, its rows kept: the kit took it away; one deleted from
  // its column's menu is hidden too, and tombstoned so the kit does not bring it back
  const hidden = one<{ name: string; key: string | null }>(
    world.db,
    'SELECT name, key FROM fields WHERE table_id = ? AND hidden = 1 AND (key = ? OR name = ?)',
    t.id,
    fname,
    fname,
  )
  if (hidden && world.shape.tombstoned(t.module.id, 'field', hidden.key ?? hidden.name))
    return `${hidden.name} in ${t.name}, which was deleted`
  const kit = hidden
    ? one<{ kit: string; version: string }>(
        world.db,
        'SELECT kit, version FROM kits WHERE module_id = ?',
        t.module.id,
      )
    : undefined
  const name = hidden?.name ?? fname
  return kit
    ? `${name} in ${t.name}, which ${kit.kit} ${kit.version} removed`
    : `${name} in ${t.name}, which is no longer there`
}

// What a tab relies on that is gone now, each in words; none when it has all it needs.
export function missingOf(world: World, tab: string): string[] {
  const t = one<TabRow>(world.db, 'SELECT * FROM tabs WHERE id = ?', tab)
  if (!t) return []
  const rel = (t.relies_on ? JSON.parse(t.relies_on) : {}) as Partial<Relies>
  const fields = [...new Set([...(rel.fields ?? []), ...sourcedFields(world, tab)])]
  const gone = fields.flatMap((f) => fieldGone(world, f, t.module_id) ?? [])
  const connected = new Set(
    world.connections
      .list()
      .filter((c) => c.state === 'connected')
      .map((c) => c.connector),
  )
  for (const c of rel.connections ?? [])
    if (!connected.has(c)) gone.push(`a ${c} connection, which is not connected`)
  const components = new Set(componentsOf(world).map((c) => c.name))
  for (const c of rel.components ?? [])
    if (!components.has(c)) gone.push(`the ${c} component, which is no longer there`)
  return gone
}

// The card's own call: its Ask Alpha to fix it asks the Chief of staff, in those words
export const TAB_NEEDS = 'tab_needs'

// The tab's own line: "Needs Revenue in Months, which Ledger 0.2.0 removed."
export const needsWords = (gone: string[]): string | null =>
  gone.length ? `Needs ${gone.join('; and ')}.` : null

// At install, update and every start: one card per tab that lacks something, offering to ask Alpha
// to fix it; a card whose tab has all it needs again is withdrawn.
export function syncTabNeeds(world: World): void {
  const tabs = all<TabRow>(world.db, 'SELECT * FROM tabs')
  for (const t of tabs) {
    const gone = missingOf(world, t.id)
    const key = `tab-needs:${t.id}`
    const waiting = world.cards.waiting().find((c) => c.restsOn.includes(key))
    if (!gone.length) {
      if (waiting)
        world.cards.withdraw(waiting.id, { kind: 'system' }, `${t.title} has what it needs again.`)
      continue
    }
    const words = `The ${t.title} tab ${needsWords(gone)?.replace(/^Needs/, 'needs')}`
    if (waiting?.words === words) continue
    if (waiting) world.cards.withdraw(waiting.id, { kind: 'system' }, 'What it lacks changed.')
    const table = world.shape.table(t.table_id)
    world.cards.open({
      kind: 'suggestion',
      words,
      help: `The tab keeps the last it made on each row and makes nothing new until this is fixed. Ask Alpha to fix it, or leave it.`,
      restsOn: [key, `${t.title} on ${table?.name ?? 'its table'}`],
      options: ['Ask Alpha to fix it', 'Leave it'],
      call: { tool: TAB_NEEDS, input: { tab: t.id } },
      actor: { kind: 'system' },
      module: t.module_id,
    })
  }
}
