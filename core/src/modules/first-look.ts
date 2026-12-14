// A build is not done until what its module first read for real is compared with the pages it came
// from (the job search plan, 13 Dec: checks on real results). Before Ready, the builder reads a few
// real items of each source the module reads, or says why it cannot, and Ready says which were not
// checked on real data. After Turn it on, a few of the rows its first runs read off pages are put to
// the builder, and its turn does not end until it has opened each one's page and said what matches
// (the build tool's compared); a value that does not is fixed on a copy. Where nothing was read yet
// (a sign-in missing, a run that failed), the look waits, and the builder is woken when rows come.
import { all, one } from '../world/db.ts'
import { Refused } from '../world/kinds.ts'
import type { World } from '../world/world.ts'
import { builtFrom } from './build-draft.ts'
import { readKit } from './kits/read.ts'

const MOST = 5 // rows put to the builder: enough to see a reading is right, few enough to open

export interface Owed {
  task: string
  module: string
  rows: { id: string; table: string; name: string; url: string; values: Record<string, unknown> }[]
}

// The latest Turn it on of a build: the line its module came in or changed by.
function turnedOn(world: World, task: string): { line: number; at: string } | null {
  const l = one<{ id: number; at: string }>(
    world.db,
    "SELECT id, at FROM journal WHERE kind = 'built' AND json_extract(data, '$.build') = ? ORDER BY id DESC LIMIT 1",
    task,
  )
  return l ? { line: l.id, at: l.at } : null
}

// Whether the builder said how the rows compared since that Turn it on.
const compared = (world: World, task: string, since: number) =>
  !!one(
    world.db,
    "SELECT 1 FROM journal WHERE kind = 'noted' AND id > ? AND json_extract(data, '$.compared') = ?",
    since,
    task,
  )

// The rows its module's workflows read off pages since its Turn it on, a few, from as many pages'
// sites as there are, the newest first.
export function owedLook(world: World, task: string): Owed | 'waiting' | null {
  const module = builtFrom(world, task)
  const on = turnedOn(world, task)
  if (!module || !on || compared(world, task, on.line)) return null
  const tables = new Set(world.shape.within(module).flatMap((m) => world.shape.tables(m)))
  const found: { host: string; row: Owed['rows'][number] }[] = []
  for (const t of tables) {
    for (const r of world.records.list(t.id)) {
      const p = Object.values(r.provenance).find(
        (x) =>
          x.kind === 'looked_up' &&
          !!x.source.url &&
          x.source.connector?.startsWith('automation:') &&
          x.at >= on.at,
      )
      if (!p?.source.url) continue
      found.push({
        host: hostOf(p.source.url),
        row: {
          id: r.id,
          table: t.name,
          name: world.rowName(t, r.values) || 'a row',
          url: p.source.url,
          values: Object.fromEntries(
            t.fields
              .filter((f) => !f.kept && !f.sensitive && r.values[f.slug] != null)
              .map((f) => [f.name, r.values[f.slug]]),
          ),
        },
      })
    }
  }
  if (!found.length) return readsOutside(world, module) ? 'waiting' : null
  // one from each site in turn, until there are enough
  const bySite = new Map<string, Owed['rows']>()
  for (const f of found.reverse()) bySite.set(f.host, [...(bySite.get(f.host) ?? []), f.row])
  const rows: Owed['rows'] = []
  while (rows.length < MOST && [...bySite.values()].some((l) => l.length))
    for (const l of bySite.values()) {
      const r = l.shift()
      if (r && rows.length < MOST) rows.push(r)
    }
  return { task, module, rows }
}

const hostOf = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

// The sources a module reads outside Alpha, by its manifest: the sites its scripts read, and the
// connections it reads through.
export function sourcesOf(dir: string): string[] {
  try {
    const m = readKit(dir).manifest
    return [...m.network, ...m.uses.flatMap((u) => (u.connector ? [u.connector] : []))]
  } catch {
    return []
  }
}
const readsOutside = (world: World, module: string): boolean => {
  const m = world.shape.module(module)
  return !!m && sourcesOf(m.dir).length > 0
}

// What keeps a build's turn going while its first real rows are not compared: the rows, and how.
export function lookWords(o: Owed): string {
  return [
    'Before you finish: open the page of each of these rows its first runs read, and compare its values with what the page says. A page behind their sign-in is read through its connection, by the tool of it that reads one (a posting, a message), never left unopened for that.',
    ...o.rows.map(
      (r) =>
        `- ${r.id} (${r.table}, ${r.name}): ${r.url}\n  read as ${Object.entries(r.values)
          .map(
            ([k, v]) =>
              `${k}: ${String(typeof v === 'object' ? JSON.stringify(v) : v).slice(0, 120)}`,
          )
          .join('; ')}`,
    ),
    'Then the build tool, action compared: each row with what does not match, or why its page could not be opened. A value read wrong is fixed on a copy (mend), never by hand on the row.',
  ].join('\n')
}

// The builder's word on each owed row, kept; what it found wrong, for the person.
export function keepCompared(
  world: World,
  o: Owed,
  given: {
    row: string
    wrong?: { field: string; page_says: string }[] | undefined
    cannot?: string | undefined
  }[],
  by: { actor: { kind: 'alpha'; id: string } | { kind: string; id?: string }; user: string },
): string {
  const missing = o.rows.filter((r) => !given.some((g) => g.row === r.id))
  if (missing.length)
    throw new Refused(
      `Say how each row compared, by its id: ${missing.map((r) => `${r.id} (${r.name})`).join(', ')} ${missing.length === 1 ? 'is' : 'are'} not said.`,
    )
  const wrong = given.flatMap((g) =>
    (g.wrong ?? []).map((w) => {
      const r = o.rows.find((x) => x.id === g.row)
      return `${w.field} on ${r?.name ?? g.row} (the page says ${w.page_says})`
    }),
  )
  const cannot = given.filter((g) => g.cannot?.trim())
  const right = given.length - cannot.length - given.filter((g) => g.wrong?.length).length
  world.line({
    actor: by.actor as never,
    kind: 'noted',
    words: [
      `Compared ${given.length - cannot.length} of the first real rows with their pages: ${right} as read`,
      wrong.length ? `; wrong: ${wrong.join(', ')}` : '',
      cannot.length
        ? `; ${cannot.length} could not be opened (${cannot.map((c) => c.cannot?.trim()).join('; ')})`
        : '',
      '.',
    ].join(''),
    data: { compared: o.task, rows: given },
    user: by.user,
    module: o.module,
  })
  return wrong.length
    ? `Kept. ${wrong.length === 1 ? 'A value was' : `${wrong.length} values were`} read wrong: ${wrong.join(', ')}. Fix the reading on a copy (the build tool's mend), and tell the person in a line what was wrong and that it is being fixed.`
    : 'Kept. Tell the person in a line that the first real rows match their pages, and finish.'
}

// The builds that owe a look at their first real rows and now have them: each to be woken once.
export function looksDue(world: World, module: string): string[] {
  const tasks = all<{ task: string }>(
    world.db,
    "SELECT DISTINCT json_extract(data, '$.build') AS task FROM journal WHERE kind = 'built' AND json_extract(data, '$.module') = ?",
    module,
  )
  return tasks
    .map((t) => t.task)
    .filter((task) => {
      const owed = owedLook(world, task)
      if (!owed || owed === 'waiting') return false
      const on = turnedOn(world, task)
      return !one(
        world.db,
        "SELECT 1 FROM journal WHERE kind = 'noted' AND id > ? AND json_extract(data, '$.looking') = ?",
        on?.line ?? 0,
        task,
      )
    })
}
