// Proof that stays (the Module builder redesign, step 4): a module's checks are its tests
// (tests/<name>.yaml), run again by the core, not the model, after any change to its files or
// tables, by any door. A turn that changed a module hears, before it ends, a check its change
// broke; a change with no turn (a kit's update, the person's own edit in the window) puts a card on
// Home only when a check that passed now fails. A failing check never refuses the change.
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { all, one } from '../world/db.ts'
import type { Module } from '../world/shape/index.ts'
import type { World } from '../world/world.ts'
import { testModule } from './parts.ts'

// what changes a module's files or tables, as the journal says it
const CHANGES = ['shaped', 'made', 'kept', 'removed', 'installed']
export const CHECK_BROKE = 'check_broke'

export interface Ran {
  passed: string[]
  failed: { name: string; why: string }[]
}

// A check as the person reads it: its test's name in words.
export const checkWords = (name: string) => name.replaceAll('-', ' ')

// A module's checks, by name: its tests' files.
export function checkNames(m: Module): string[] {
  const dir = join(m.dir, 'tests')
  return existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => f.endsWith('.yaml'))
        .map((f) => f.replace(/\.yaml$/, ''))
        .sort()
    : []
}

// What the newest run of a module's checks found, and when.
export function lastRan(world: World, module: string): (Ran & { id: number; at: string }) | null {
  const l = one<{ id: number; at: string; data: string }>(
    world.db,
    "SELECT id, at, data FROM journal WHERE kind = 'checks_ran' AND module_id = ? ORDER BY id DESC LIMIT 1",
    module,
  )
  if (!l) return null
  const d = JSON.parse(l.data) as Partial<Ran>
  return { id: l.id, at: l.at, passed: d.passed ?? [], failed: d.failed ?? [] }
}

// A module's checks as Module details shows them: each with how it last came out, and when.
export function checksOf(world: World, m: Module) {
  const last = lastRan(world, m.id)
  return checkNames(m).map((name) => {
    const failed = last?.failed.find((f) => f.name === name)
    const passed = last?.passed.includes(name)
    return {
      name,
      result: failed ? ('failed' as const) : passed ? ('passed' as const) : null,
      why: failed?.why ?? null,
      at: failed || passed ? (last?.at ?? null) : null,
    }
  })
}

// Run a module's checks now, each in a world of its own on its recorded answers, and journal what
// they found. Those that passed last time and fail now are the ones a change broke.
export async function runChecks(
  world: World,
  m: Module,
  by: { turn?: string | null; user?: string | null; after: string },
): Promise<Ran & { broke: { name: string; why: string }[] }> {
  const before = lastRan(world, m.id)
  // a module that cannot even be made for its checks fails every one of them, with why
  const names = checkNames(m)
  const ran: Ran = names.length
    ? await testModule(world, m, null).catch((err) => ({
        passed: [],
        failed: names.map((name) => ({
          name,
          why: err instanceof Error ? err.message : String(err),
        })),
      }))
    : { passed: [], failed: [] }
  const broke = ran.failed.filter((f) => before?.passed.includes(f.name))
  // a card for a check that broke closes itself once they all pass again
  if (!ran.failed.length)
    for (const c of world.cards.waiting())
      if (c.call?.tool === CHECK_BROKE && (c.call.input as { module?: string }).module === m.id)
        world.cards.withdraw(c.id, { kind: 'system' }, 'Its checks pass again.')
  world.line({
    actor: { kind: 'system' },
    kind: 'checks_ran',
    words: ran.failed.length
      ? `${m.name}: checks after ${by.after}, ${ran.passed.length} passed, ${ran.failed.length} failed (${ran.failed.map((f) => checkWords(f.name)).join(', ')}).`
      : `${m.name}: checks after ${by.after}, all ${ran.passed.length} passed.`,
    data: { ...ran, broke: broke.map((b) => b.name), after: by.after },
    module: m.id,
    user: by.user ?? null,
    turn: by.turn ?? null,
  })
  return { ...ran, broke }
}

// The modules with checks whose files or tables changed since their checks last ran: those a turn
// changed, or (with no turn) those changed outside any turn.
function changedSinceChecks(world: World, turn: string | null): Module[] {
  const rows = all<{ module_id: string; id: number }>(
    world.db,
    `SELECT module_id, max(id) AS id FROM journal
     WHERE module_id IS NOT NULL AND kind IN (${CHANGES.map(() => '?').join(', ')})
       AND ${turn ? 'turn_id = ?' : 'turn_id IS NULL'}
     GROUP BY module_id`,
    ...CHANGES,
    ...(turn ? [turn] : []),
  )
  return rows.flatMap((r) => {
    const m = world.shape.module(r.module_id)
    if (!m || !checkNames(m).length) return []
    const last = lastRan(world, m.id)
    return !last || last.id < r.id ? [m] : []
  })
}

// At the end of a turn: the modules it changed have their checks run, and what the change broke
// is said to the turn, to tell the person first and mend; nothing when nothing broke.
export async function turnChecks(world: World, turn: string | null): Promise<string | null> {
  if (!turn) return null
  const said: string[] = []
  for (const m of changedSinceChecks(world, turn)) {
    const r = await runChecks(world, m, { turn, after: 'this turn’s change' })
    for (const b of r.broke)
      said.push(`In ${m.name}, the check “${checkWords(b.name)}” no longer passes: ${b.why}`)
  }
  return said.length
    ? `${said.join('; ')}. Tell the person that first, in a line, then mend it (and try it again) or say why you leave it.`
    : null
}

// The scheduler's job: a module changed outside any turn has its checks run, and a check that
// passed and now fails puts a card on Home (closing one already there for the same module).
export async function checkChanged(world: World, owner: string | null): Promise<boolean> {
  let opened = false
  for (const m of changedSinceChecks(world, null)) {
    const r = await runChecks(world, m, { after: 'a change made outside a chat' })
    if (!r.broke.length) continue
    world.cards.open({
      kind: 'question',
      words: `In ${m.name}, the check “${checkWords(r.broke[0]?.name ?? '')}” no longer passes`,
      detail: r.broke.map((b) => `- ${checkWords(b.name)}: ${b.why}`).join('\n'),
      options: ['Ask Alpha to fix it', 'Leave it'],
      call: { tool: CHECK_BROKE, input: { module: m.id } },
      module: m.id,
      user: owner,
      actor: { kind: 'system' },
    })
    opened = true
  }
  return opened
}
