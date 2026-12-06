// A journey's checks on workflows (the workflows design, 6 Dec), read from the world, never from
// the model's prose: the workflows of the firm's own modules, each with its start and its steps in
// order; their sources kept as rows; no two steps that are copies of one another; what a
// workflow's newest run did; the rows standing in a state, and whether another table picked each
// of them up; and the rows of a table that carry a name.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { automations, whenWords } from '../modules/automations.ts'
import { installedKits } from '../modules/kits/index.ts'
import { didIn } from '../modules/runs/workflow.ts'
import { all } from '../world/db.ts'
import type { World } from '../world/world.ts'

export const WorkflowChecks = [
  // a workflow whose name fits, whose start in words fits, and whose steps fit these patterns in
  // this order (others may sit between them): at least one, or exactly so many
  z.object({
    workflow: z.object({
      name: z.string().optional(),
      starts: z.string().optional(),
      steps: z.array(z.string()).optional(),
      count: z.number().optional(),
    }),
  }),
  // every one of these addresses (a path of the made-up site) held by a row of a setup table
  z.object({ sources_as_rows: z.array(z.string()) }),
  // steps that are copies: the same code run with other fixed inputs, so many at most
  z.object({ copies: z.number() }),
  // the newest run of the workflow whose name, or start in words, fits: ended as said, its words
  // fitting a pattern
  z.object({
    workflow_ran: z.object({
      name: z.string().optional(),
      starts: z.string().optional(),
      state: z.enum(['ok', 'failed', 'stopped']).optional(),
      says: z.string().optional(),
    }),
  }),
  // the rows of the firm's tables whose choice holds this state: so many
  z.object({
    in_state: z.object({
      state: z.string(),
      at_least: z.number().optional(),
      at_most: z.number().optional(),
    }),
  }),
  // every row in this state has a row of a table named like this pointing at it
  z.object({ picked_up: z.object({ state: z.string(), by: z.string() }) }),
  // the rows of tables named like this whose name fits: so many
  z.object({ named_rows: z.object({ table: z.string(), name: z.string(), count: z.number() }) }),
  // what one step of the workflow's newest run added and changed, read from its run's own lines
  z.object({
    step_did: z.object({
      workflow: z.string(),
      step: z.string(),
      added: z.number().optional(),
      changed: z.number().optional(),
    }),
  }),
] as const

type Saw = { check: string; ok: boolean; saw: string }
interface Workflow {
  id: string
  name: string
  starts: string
  steps: { name: string; script: string | null }[]
  dir: string
}

// The firm's modules: built here or installed from a kit, never Alpha's own (People, Calendar).
function firm(world: World): string[] {
  const own = new Set(
    installedKits(world)
      .filter((k) => k.core)
      .map((k) => k.module),
  )
  return all<{ id: string }>(world.db, 'SELECT id FROM modules')
    .map((m) => m.id)
    .filter((m) => !own.has(m))
}

// The workflows of the firm's own modules, each with its steps in order.
function workflowsOf(world: World): Workflow[] {
  return firm(world).flatMap((m) =>
    automations(world, m).map((a) => ({
      id: a.id,
      name: a.name,
      starts: whenWords(a.trigger),
      steps: a.steps.map((s) => ({ name: s.name, script: s.runs?.script ?? null })),
      dir: world.shape.module(m)?.dir ?? '',
    })),
  )
}

// A script's code with its words, numbers and comments taken out, so two that differ only in
// what they are pointed at read the same.
function bare(dir: string, script: string | null): string | null {
  const file = script ? join(dir, script) : ''
  if (!file || !existsSync(file)) return null
  return readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '')
    .replace(/(['"`])(?:\\.|(?!\1)[^\\])*\1/g, "''")
    .replace(/\b\d+(\.\d+)?\b/g, '0')
    .replace(/\s+/g, ' ')
    .trim()
}

const fits = (pattern: string, words: string) => new RegExp(pattern, 'i').test(words)
const showFlow = (w: Workflow) =>
  `${w.name} (${w.starts}): ${w.steps.map((s) => s.name).join(' → ')}`

// The rows of the firm's tables whose choice field holds the state, each with its table.
function inState(world: World, state: string) {
  const tables = firm(world).flatMap((m) => world.shape.tables(m))
  return tables.flatMap((t) => {
    const fields = t.fields.filter((f) =>
      f.choices.some((c) => c.toLowerCase() === state.toLowerCase()),
    )
    return world.records
      .list(t.id)
      .filter((r) =>
        fields.some((f) => String(r.values[f.slug] ?? '').toLowerCase() === state.toLowerCase()),
      )
      .map((r) => ({ table: t, row: r }))
  })
}

export function workflowCheck(check: object, world: World): Saw | null {
  if ('workflow' in check) {
    const c = check.workflow as { name?: string; starts?: string; steps?: string[]; count?: number }
    const all = workflowsOf(world)
    const found = all.filter((w) => {
      if (c.name && !fits(c.name, w.name)) return false
      if (c.starts && !fits(c.starts, w.starts)) return false
      let at = 0
      for (const p of c.steps ?? []) {
        while (at < w.steps.length && !fits(p, w.steps[at]?.name ?? '')) at++
        if (at++ >= w.steps.length) return false
      }
      return true
    })
    const what = [
      c.name && `named like /${c.name}/`,
      c.starts && `starting /${c.starts}/`,
      c.steps && `with steps ${c.steps.map((s) => `/${s}/`).join(' → ')}`,
    ]
    return {
      check: `${c.count ?? 'a'} workflow(s) ${what.filter(Boolean).join(', ')}`,
      ok: c.count === undefined ? found.length > 0 : found.length === c.count,
      saw: all.map(showFlow).join('; ') || 'no workflows',
    }
  }
  if ('sources_as_rows' in check) {
    const wanted = check.sources_as_rows as string[]
    const setup = firm(world)
      .flatMap((m) => world.shape.tables(m))
      .filter((t) => t.setup)
    const values = setup.flatMap((t) =>
      world.records.list(t.id).flatMap((r) => Object.values(r.values).map(String)),
    )
    const missing = wanted.filter((p) => !values.some((v) => v.includes(p)))
    return {
      check: `${wanted.length} source(s) kept as rows of a setup table`,
      ok: !missing.length,
      saw: !setup.length
        ? 'no setup tables'
        : `${setup.map((t) => `${t.name} (${world.records.count(t.id)} rows)`).join(', ')}${missing.length ? `; not there: ${missing.join(', ')}` : ''}`,
    }
  }
  if ('copies' in check) {
    const steps = workflowsOf(world).flatMap((w) =>
      w.steps.map((s) => ({ w, s, code: bare(w.dir, s.script) })),
    )
    const groups = new Map<string, string[]>()
    for (const x of steps) {
      if (!x.code) continue
      groups.set(x.code, [...(groups.get(x.code) ?? []), `${x.w.name}: ${x.s.name}`])
    }
    const copies = [...groups.values()].filter((g) => g.length > 1)
    const extra = copies.reduce((n, g) => n + g.length - 1, 0)
    return {
      check: `at most ${check.copies} step(s) that copy another`,
      ok: extra <= (check.copies as number),
      saw: copies.map((g) => g.join(' = ')).join('; ') || `none among ${steps.length} step(s)`,
    }
  }
  if ('workflow_ran' in check) {
    const c = check.workflow_ran as {
      name?: string
      starts?: string
      state?: string
      says?: string
    }
    const w = workflowsOf(world).find(
      (x) => (!c.name || fits(c.name, x.name)) && (!c.starts || fits(c.starts, x.starts)),
    )
    const run = w
      ? all<{ state: string; words: string | null }>(
          world.db,
          'SELECT state, words FROM runs WHERE automation_id = ? AND parent IS NULL ORDER BY started_at DESC LIMIT 1',
          w.id,
        )[0]
      : undefined
    return {
      check: `the newest run of the workflow ${c.name ? `/${c.name}/` : `starting /${c.starts}/`}${c.state ? ` ended ${c.state}` : ''}${c.says ? `, saying /${c.says}/` : ''}`,
      ok:
        !!run && (!c.state || run.state === c.state) && (!c.says || fits(c.says, run.words ?? '')),
      saw: !w ? 'no such workflow' : run ? `${run.state}: ${run.words ?? ''}` : 'it never ran',
    }
  }
  if ('in_state' in check) {
    const c = check.in_state as { state: string; at_least?: number; at_most?: number }
    const rows = inState(world, c.state)
    return {
      check: `${c.at_least ?? 0} to ${c.at_most ?? 'any'} row(s) ${c.state}`,
      ok: rows.length >= (c.at_least ?? 0) && rows.length <= (c.at_most ?? Infinity),
      saw: rows.map((x) => world.rowName(x.table, x.row.values)).join('; ') || 'none',
    }
  }
  if ('picked_up' in check) {
    const c = check.picked_up as { state: string; by: string }
    const rows = inState(world, c.state)
    const by = firm(world)
      .flatMap((m) => world.shape.tables(m))
      .filter((t) => fits(c.by, t.name))
    const pointing = new Set(
      by.flatMap((t) =>
        world.records
          .list(t.id)
          .flatMap((r) =>
            t.fields.filter((f) => f.relatesTo).flatMap((f) => [r.values[f.slug]].flat()),
          ),
      ),
    )
    const left = rows.filter((x) => !pointing.has(x.row.id))
    return {
      check: `every row ${c.state} picked up by a table like /${c.by}/`,
      ok: rows.length > 0 && by.length > 0 && !left.length,
      saw: !rows.length
        ? `no rows ${c.state}`
        : !by.length
          ? `no table like /${c.by}/`
          : left.length
            ? `not picked up: ${left.map((x) => world.rowName(x.table, x.row.values)).join('; ')}`
            : `${rows.length}, all picked up`,
    }
  }
  if ('step_did' in check) {
    const c = check.step_did as { workflow: string; step: string; added?: number; changed?: number }
    const w = workflowsOf(world).find((x) => fits(c.workflow, x.name))
    const run = w
      ? all<{ id: string }>(
          world.db,
          'SELECT s.id FROM runs s JOIN runs r ON r.id = s.parent WHERE r.automation_id = ? AND s.step = ? ORDER BY r.started_at DESC LIMIT 1',
          w.id,
          w.steps.find((s) => fits(c.step, s.name))?.name ?? '',
        )[0]
      : undefined
    const did = run ? didIn(world, [run.id]) : null
    const [added, changed] = [did?.added.size ?? 0, did?.changed.size ?? 0]
    return {
      check: `the step /${c.step}/ of /${c.workflow}/ added ${c.added ?? 'any'} and changed ${c.changed ?? 'any'} row(s), by its run's lines`,
      ok:
        !!run &&
        (c.added === undefined || added === c.added) &&
        (c.changed === undefined || changed === c.changed),
      saw: !w ? 'no such workflow' : run ? `added ${added}, changed ${changed}` : 'it never ran',
    }
  }
  if ('named_rows' in check) {
    const c = check.named_rows as { table: string; name: string; count: number }
    const rows = firm(world)
      .flatMap((m) => world.shape.tables(m))
      .filter((t) => fits(c.table, t.name))
      .flatMap((t) =>
        world.records
          .list(t.id)
          .map((r) => world.rowName(t, r.values))
          .filter((n) => fits(c.name, n)),
      )
    return {
      check: `${c.count} row(s) named like /${c.name}/ in a table like /${c.table}/`,
      ok: rows.length === c.count,
      saw: rows.join('; ') || 'none',
    }
  }
  return null
}
