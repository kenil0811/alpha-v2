// The walls on an automation's run: what its file lets it touch, read and do, and its budget.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Manifest } from '@alpha/kit-sdk'
import { parse } from 'yaml'
import { one } from '../../world/db.ts'
import type { Table } from '../../world/shape/index.ts'
import type { World } from '../../world/world.ts'
import {
  type Automation,
  type AutomationFile,
  automations,
  readAutomation,
} from '../automations.ts'
import type { AutomationRunner } from './runner.ts'
import type { RunPlace } from './types.ts'

// Who a run serves: the person, and the desk's turn when the desk started it, so a card it
// opens shows in that turn; and the task it works on, when it was started on one.
// What an automation's file lets its run do, enforced where each call lands: the tables it may write
// (touches), the tables it may read (its module's and its kit's uses), and the calls with an
// effect it may make (effects; a file that says nothing is an older one, allowed and said).
export interface Walls {
  kind: 'file' | 'try' | 'check' // an automation's file, a try from the chat, or an agent's check
  touches: Set<string> // table names, lower case
  reads: Set<string> | null // none: any table
  effects: Set<string> | null
  connectors: Set<string> // the connectors whose reads it may use: its kit's uses, lower case
  // the states its step's outcomes set, by field, lower case: they move the person's on (W16)
  moves?: Record<string, string[]>
}

// A connector or a table an automation needs that is not there (needs), in words.
export function unmetNeeds(world: World, file: AutomationFile): string[] {
  const out: string[] = []
  const connected = new Set(
    world.connections
      .list()
      .filter((c) => c.state === 'connected')
      .map((c) => c.connector.toLowerCase()),
  )
  for (const c of file.needs.connectors)
    if (!connected.has(c.toLowerCase())) out.push(`${c} connected`)
  // a kit's table by its lasting key too, whatever the person calls it now (rules M5)
  const keys = new Set(world.shape.tables().flatMap((t) => (t.key ? [t.key.toLowerCase()] : [])))
  for (const t of file.needs.tables)
    if (!world.shape.table(t) && !keys.has(t.toLowerCase())) out.push(`a table called ${t}`)
  return out.length ? out : []
}

// An automation's file, read again at each run, so an edit counts at once.
export function fileOf(
  runner: AutomationRunner,
  automationId: string,
  module: RunPlace,
): AutomationFile | null {
  const a = automations(runner.world).find((x) => x.id === automationId)
  if (!a) return null
  const path = join(module.dir, a.file)
  return existsSync(path) ? readAutomation(path) : null
}

const lower = (names: string[]) => new Set(names.map((n) => n.toLowerCase()))

// The module's own tables and those of the modules inside it, and its kit's uses: the other kits'
// tables, and the connectors whose reads it may use; a run's walls take a table by its name or its
// lasting key (api.ts).
function reach(
  runner: AutomationRunner,
  module: { id: string; dir: string },
): { own: string[]; uses: string[]; connectors: string[] } {
  const own = runner.world.shape
    .within(module.id)
    .flatMap((id) => runner.world.shape.tables(id).map((t) => t.name))
  const uses = usesOf(module.dir)
  return {
    own,
    uses: uses.flatMap((u) => u.tables),
    connectors: uses.flatMap((u) => (u.connector ? [u.connector] : [])),
  }
}

// What a module says it uses, from its module.yaml: a kit's or one made here (whose module.yaml
// is not a kit's, so only its uses are read).
export function usesOf(dir: string) {
  const manifest = join(dir, 'module.yaml')
  if (!existsSync(manifest)) return []
  const y = parse(readFileSync(manifest, 'utf8')) as { uses?: unknown } | null
  return Manifest.shape.uses.safeParse(y?.uses ?? []).data ?? []
}

// A table of a module this one names in its uses, by the name its kit gave it: that module's, whatever
// another module calls a table of its own.
export function usedTable(world: World, dir: string, name: string): Table | undefined {
  for (const u of usesOf(dir)) {
    if (!u.kit || !u.tables.some((t) => t.toLowerCase() === name.toLowerCase())) continue
    const m = world.shape.ownModule(u.kit)
    const t = m
      ? world.shape.tables(m.id).find((x) => (x.key ?? x.name).toLowerCase() === name.toLowerCase())
      : undefined
    if (t) return t
  }
  return undefined
}

// The connectors a module's kit names in its uses, lower case: whose reads its scripts may use.
export const connectorsOf = (dir: string): Set<string> =>
  lower(usesOf(dir).flatMap((u) => (u.connector ? [u.connector] : [])))

// An agent's check only looks: any table, and the sites on the agent's list. It writes nothing.
const CHECK: Walls = {
  kind: 'check',
  touches: new Set(),
  reads: null,
  effects: new Set(['browser.open', 'browser.extract']),
  connectors: new Set(),
}

// A try of a script from the chat has no automation file, so its module is its wall: it writes the
// module's own tables and reads those and its kit's uses.
// Its effects are not walled here: a try is how a reader is tried before it runs on its own, and
// a site not on the module's list waits on the person's card as ever.
export function wallsForTry(runner: AutomationRunner, module: RunPlace): Walls {
  if (!module.id) return CHECK
  const { own, uses, connectors } = reach(runner, { id: module.id, dir: module.dir })
  return {
    kind: 'try',
    touches: lower(own),
    reads: lower([...own, ...uses]),
    effects: null,
    connectors: lower(connectors),
  }
}

export function wallsFor(
  runner: AutomationRunner,
  module: RunPlace,
  file: AutomationFile,
  step: string | null = null,
): Walls {
  if (!module.id) return CHECK
  const { own, uses, connectors } = reach(runner, { id: module.id, dir: module.dir })
  // a workflow's step that wakes an agent runs a check, which only looks as an agent's does
  // (rules R7): its module's tables and what it reads, the pages on its list, and no writes
  const s =
    file.steps.find((x) => x.name === step) ?? (file.steps.length === 1 ? file.steps[0] : undefined)
  if (s?.wakes)
    return {
      kind: 'check',
      touches: new Set(),
      reads: lower([...own, ...uses]),
      effects: new Set(['browser.open', 'browser.extract']),
      connectors: lower(connectors),
    }
  const moves: Record<string, string[]> = {}
  for (const o of s?.outcomes ?? [])
    for (const [f, v] of Object.entries(o.sets ?? {}))
      moves[f.toLowerCase()] = [...(moves[f.toLowerCase()] ?? []), String(v).toLowerCase()]
  return {
    kind: 'file',
    ...(Object.keys(moves).length ? { moves } : {}),
    // a file that names no tables writes its module's own, as a try does
    touches: lower(file.touches ?? own),
    reads: lower([...own, ...uses]),
    effects: file.effects ? lower(file.effects) : null,
    connectors: lower(connectors),
  }
}

// The runs an automation has started in the last day, against the runs of its budget.
export function overRuns(
  runner: AutomationRunner,
  a: Automation,
  file: AutomationFile,
  nowMs: number,
): boolean {
  const n = Number(
    one<{ n: number }>(
      runner.world.db,
      'SELECT count(*) AS n FROM runs WHERE automation_id = ? AND parent IS NULL AND started_at >= ? AND (data IS NULL OR (data NOT LIKE \'%"skipped":true%\' AND data NOT LIKE \'%"quiet":true%\' AND data NOT LIKE \'%"on":{%\'))',
      a.id,
      new Date(nowMs - 86_400_000).toISOString(),
    )?.n ?? 0,
  )
  return n >= file.budget.runs
}
