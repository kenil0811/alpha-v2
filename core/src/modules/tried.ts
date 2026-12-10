// Nothing untried runs on the firm's rows (Kenil, 1 Dec: an automation kept on ran its untried
// script on his rent rows at once, failed twice and left a card). A try that passes notes the code
// it ran, by a hash of its script's folder; an automation an agent keeps runs only once its code has
// such a try since it last changed, and waits paused until then.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { all, run } from '../world/db.ts'
import type { Module, WriteCtx } from '../world/shape/index.ts'
import type { World } from '../world/world.ts'
import { type Automation, automations, stepScripts } from './automations.ts'
import { heldForBuild } from './builds.ts'

// The folder a script lives in (scripts/<name>/), and the hash of everything in it.
export const scriptFolder = (path: string): string =>
  dirname(path.replace(/^\.\//, '')).replace(/\/+$/, '')

export function codeHash(module: Module, script: string): string | null {
  const dir = join(module.dir, scriptFolder(script))
  if (!existsSync(dir)) return null
  const h = createHash('sha256')
  const walk = (d: string, at: string) => {
    for (const f of readdirSync(d).sort()) {
      if (f.startsWith('.')) continue
      const p = join(d, f)
      if (statSync(p).isDirectory()) walk(p, `${at}${f}/`)
      else h.update(`${at}${f}\n`).update(readFileSync(p))
    }
  }
  walk(dir, '')
  return h.digest('hex').slice(0, 16)
}

// A try that passed, noted on the firm's journal: what code it ran, as it was then.
export function noteTried(world: World, module: Module, script: string, what: string): void {
  const hash = codeHash(module, script)
  if (!hash) return
  world.line({
    actor: { kind: 'alpha' },
    kind: 'tried',
    words: `Tried ${what} in a world of its own, on made-up rows: it worked.`,
    data: { module: module.id, script: scriptFolder(script), hash },
    module: module.id,
  })
}

// Whether an automation's code, as it is now, has a try that passed: every script its steps run
// (one with no script has none to try).
export function automationTried(world: World, id: string): boolean {
  const a = automations(world).find((x) => x.id === id)
  const m = a?.module ? world.shape.module(a.module) : undefined
  const scripts = a ? stepScripts(a) : []
  return !scripts.length || (!!m && scripts.every((s) => tried(world, m, s)))
}

// A workflow of several steps as it runs now: its steps in order and the code each runs, so a try
// of it counts only while none of them changed.
function flowHash(module: Module, steps: Automation['steps']): string {
  return createHash('sha256')
    .update(
      JSON.stringify(
        steps.map((s) => [
          s.name,
          s.runs ? codeHash(module, s.runs.script) : null,
          s.wakes ?? null,
          s.makes ?? null,
        ]),
      ),
    )
    .digest('hex')
    .slice(0, 16)
}

// A try of a whole workflow that passed, from its first step to its last, noted as the code it ran.
export function noteFlowTried(world: World, module: Module, name: string): void {
  const a = automations(world, module.id).find((x) => x.name.toLowerCase() === name.toLowerCase())
  if (!a || a.steps.length < 2) return
  world.line({
    actor: { kind: 'alpha' },
    kind: 'tried',
    words: `Tried ${a.name} from start to end in a world of its own, on made-up rows: it worked.`,
    data: { module: module.id, workflow: a.file, hash: flowHash(module, a.steps) },
    module: module.id,
  })
}

// Whether a workflow, as it is now, has a try from its first step to its last that passed: steps
// that each work alone may still hand the next one nothing (the workflows design: "each workflow
// tried from start to end"). One of a single step is its script's try.
export function workflowTried(world: World, id: string): boolean {
  const a = automations(world).find((x) => x.id === id)
  const m = a?.module ? world.shape.module(a.module) : undefined
  if (!a || !m || a.steps.length < 2) return automationTried(world, id)
  const hash = flowHash(m, a.steps)
  return all<{ data: string }>(
    world.db,
    "SELECT data FROM journal WHERE kind = 'tried' AND module_id = ? ORDER BY id DESC LIMIT 200",
    m.id,
  ).some((l) => {
    const d = JSON.parse(l.data) as { workflow?: string; hash?: string }
    return d.workflow === a.file && d.hash === hash
  })
}

// Whether the code a script runs as it is now has a try that passed.
function tried(world: World, module: Module, script: string): boolean {
  const hash = codeHash(module, script)
  if (!hash) return false
  return all<{ data: string }>(
    world.db,
    "SELECT data FROM journal WHERE kind = 'tried' AND module_id = ? ORDER BY id DESC LIMIT 200",
    module.id,
  ).some((l) => {
    const d = JSON.parse(l.data) as { script?: string; hash?: string }
    return d.script === scriptFolder(script) && d.hash === hash
  })
}

// Whether the wall paused it (its newest state line says untried), not the person.
function pausedUntried(world: World, module: Module, id: string): boolean {
  const last = all<{ data: string }>(
    world.db,
    "SELECT data FROM journal WHERE kind = 'automation' AND module_id = ? ORDER BY id DESC LIMIT 100",
    module.id,
  )
    .map((l) => JSON.parse(l.data) as { automation?: string; untried?: boolean })
    .find((d) => d.automation === id)
  return !!last?.untried
}

// After an agent keeps a file: each automation it touches (the automation itself, or one running
// the script it changed) is on only once its code has a try that passed. One that has none is
// paused; one the wall paused whose code is tried now goes on. A person's own keep (a card's Do it
// now) is theirs. What it did, in words.
export function settleTried(world: World, module: Module, rel: string, ctx: WriteCtx): string[] {
  if (ctx.actor.kind === 'person') return []
  const said: string[] = []
  const set = (id: string, state: 'on' | 'paused', words: string) => {
    run(world.db, 'UPDATE automations SET state = ? WHERE id = ?', state, id)
    world.line({
      actor: ctx.actor,
      kind: 'automation',
      words,
      data: {
        automation: id,
        state,
        ...(state === 'paused' ? { untried: true } : { tried: true }),
      },
      user: ctx.user ?? null,
      turn: ctx.turn ?? null,
      module: module.id,
    })
  }
  for (const a of automations(world, module.id)) {
    const scripts = stepScripts(a)
    if (!scripts.length) continue
    if (a.file !== rel && !scripts.some((s) => rel.startsWith(`${scriptFolder(s)}/`))) continue
    const ok = scripts.every((s) => tried(world, module, s))
    const waiting = `${a.name} is paused until a try of it passes: try it with run on made-up rows, and a try that works switches it on.`
    if (!ok && a.state === 'on') {
      set(a.id, 'paused', `${a.name} waits, paused, until a try of its code passes.`)
      said.push(waiting)
    } else if (!ok && pausedUntried(world, module, a.id)) said.push(waiting)
    else if (ok && a.state === 'paused' && pausedUntried(world, module, a.id)) {
      set(a.id, 'on', `${a.name} is on: a try of its code passed.`)
      said.push(`${a.name} is on: a try of its code passed.`)
    }
  }
  return said
}

// After a try passed: each automation running that code that the wall paused goes on, as the
// person would have had it. What went on.
export function releaseTried(world: World, module: Module, script: string): string[] {
  const out: string[] = []
  for (const a of automations(world, module.id)) {
    const scripts = stepScripts(a)
    if (!scripts.some((s) => scriptFolder(s) === scriptFolder(script))) continue
    if (
      a.state !== 'paused' ||
      !pausedUntried(world, module, a.id) ||
      !scripts.every((s) => tried(world, module, s))
    )
      continue
    // a build's automation waits for its Turn it on, tried or not (builds.ts)
    if (heldForBuild(world, a.id)) continue
    run(world.db, "UPDATE automations SET state = 'on' WHERE id = ?", a.id)
    world.line({
      actor: { kind: 'alpha' },
      kind: 'automation',
      words: `${a.name} is on: a try of its code passed.`,
      data: { automation: a.id, state: 'on', tried: true },
      module: module.id,
    })
    out.push(`${a.name} is on: a try of its code passed.`)
  }
  return out
}
