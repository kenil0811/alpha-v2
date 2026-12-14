// A journey's checks on workflows (the workflows design, 6 Dec), read from the world, never from
// the model's prose: the workflows of the firm's own modules, each with its start and its steps in
// order; their sources kept as rows; no two steps that are copies of one another; what a
// workflow's newest run did; the rows standing in a state, and whether another table picked each
// of them up; the rows of a table that carry a name; and the counts its view gives, against what
// each step's run did by its records (rules W10). A build whose draft is not in yet (its Turn it on
// not pressed) is read from the draft: its workflows and the rows it ships are the module to be.

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { bareCode } from '@alpha/kit-sdk'
import { parse } from 'yaml'
import { z } from 'zod'
import { fileOfWorkflow, workflowView } from '../api/workflow-view.ts'
import { automations, whenWords } from '../modules/automations.ts'
import { builtFrom, draftDir, draftFlows, hasDraft } from '../modules/build-draft.ts'
import { BUILD_TITLE } from '../modules/builds.ts'
import { installedKits } from '../modules/kits/index.ts'
import { askedOf } from '../modules/runs/asks.ts'
import { didIn } from '../modules/runs/workflow.ts'
import { all } from '../world/db.ts'
import { doubtsOn } from '../world/doubts.ts'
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
  // a connector a workflow's rows read through, named as one only some of them need (its file's
  // needs, some_rows), never as one it cannot start without
  z.object({ needs_for_some: z.string() }),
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
  // the rows of the firm's tables whose choice holds this state, or ever held it: so many
  z.object({
    in_state: z.object({
      state: z.string(),
      ever: z.boolean().optional(),
      at_least: z.number().optional(),
      at_most: z.number().optional(),
    }),
  }),
  // every row that came to this state has a row of a table named like this pointing at it: what
  // picks one up may move it on (a job Shortlisted, then Applying)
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
  // the counts the workflow's view gives for its newest run (its tiles' counts) equal what each
  // step's run did by its records: the rows its lines added and changed, its list's rows read and
  // failed, the rows holding each outcome's choices now, the rows each line caught
  z.object({ workflow_view: z.object({ workflow: z.string() }) }),
  // values that came in and do not look right, marked on rows of tables named like this (rules
  // D23): at least so many
  z.object({ doubted: z.object({ table: z.string(), at_least: z.number() }) }),
  // no row of tables named like this holds a value fitting this pattern without a mark on it
  z.object({ unmarked_value: z.object({ table: z.string(), value: z.string() }) }),
  // a workflow whose start in words fits has a step that asks the person, with steps after it
  // (rules W17)
  z.object({ asks_before: z.object({ starts: z.string() }) }),
  // rows a workflow's step asks about, waiting for the person now: so many
  z.object({
    asked: z.object({ at_least: z.number().optional(), at_most: z.number().optional() }),
  }),
  // a file whose name fits on a row of a table named like this
  z.object({ file_on_row: z.object({ table: z.string(), name: z.string() }) }),
  // the builder compared the first real rows of its build with their pages (the build tool's
  // compared)
  z.object({ compared: z.literal(true) }),
] as const

type Saw = { check: string; ok: boolean; saw: string }
interface Workflow {
  id: string
  name: string
  starts: string
  steps: { name: string; script: string | null }[]
  dir: string
}

// What came in and looks wrong, on the firm's tables named like the check's (rules D23).
function doubtsCheck(
  world: World,
  check: {
    doubted?: { table: string; at_least: number }
    unmarked_value?: { table: string; value: string }
  },
): Saw {
  const named = new RegExp((check.doubted ?? check.unmarked_value)?.table ?? '', 'i')
  const tables = firm(world)
    .flatMap((m) => world.shape.tables(m))
    .filter((t) => named.test(t.name))
  const marks = tables.flatMap((t) => {
    const rows = world.records.list(t.id)
    const on = doubtsOn(world.db, t, rows)
    return rows.flatMap((r) =>
      t.fields.map((f) => ({
        t,
        r,
        f,
        doubt: on.get(r.id)?.find((d) => d.field.id === f.id)?.why ?? null,
      })),
    )
  })
  if (check.doubted) {
    const n = marks.filter((m) => m.doubt)
    return {
      check: `at least ${check.doubted.at_least} value(s) marked as looking wrong`,
      ok: n.length >= check.doubted.at_least,
      saw:
        n.map((m) => `${m.f.name} on ${world.rowName(m.t, m.r.values)}: ${m.doubt}`).join('; ') ||
        'none marked',
    }
  }
  const value = new RegExp(check.unmarked_value?.value ?? '', 'i')
  const bare = marks.filter(
    (m) => !m.doubt && value.test(JSON.stringify(m.r.values[m.f.slug] ?? '')),
  )
  return {
    check: `no value /${value.source}/ without a mark`,
    ok: !bare.length,
    saw:
      bare
        .map(
          (m) =>
            `${m.f.name} on ${world.rowName(m.t, m.r.values)}: ${String(m.r.values[m.f.slug])}`,
        )
        .join('; ') || 'none',
  }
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

// The drafts of builds not turned on yet, each a kit's folder.
export const draftsWaiting = (world: World): string[] =>
  world.tasks
    .list()
    .filter(
      (t) => t.title.startsWith(BUILD_TITLE) && hasDraft(world, t.id) && !builtFrom(world, t.id),
    )
    .map((t) => draftDir(world, t.id))

// The workflows of the firm's own modules, and of a draft not in yet, each with its steps in order.
function workflowsOf(world: World): Workflow[] {
  return [
    ...firm(world).flatMap((m) =>
      automations(world, m).map((a) => ({
        id: a.id,
        name: a.name,
        starts: whenWords(a.trigger),
        steps: a.steps.map((s) => ({ name: s.name, script: s.runs?.script ?? null })),
        dir: world.shape.module(m)?.dir ?? '',
      })),
    ),
    ...draftsWaiting(world).flatMap((dir) =>
      draftFlows(dir).map((a) => ({
        id: '',
        name: a.name,
        starts: a.trigger ? whenWords(a.trigger) : '',
        steps: a.steps.map((s) => ({ name: s.name, script: s.runs?.script ?? null })),
        dir,
      })),
    ),
  ]
}

// The rows a draft ships in its setup tables, by table: every value of each, as words.
function draftSetup(dir: string): { table: string; rows: string[][] }[] {
  const read = (f: string) => {
    try {
      return (parse(readFileSync(join(dir, f), 'utf8')) ?? {}) as Record<string, unknown>
    } catch {
      return {}
    }
  }
  const tables = (read('module.yaml').tables ?? []) as { name?: string; setup?: boolean }[]
  const setup = read('setup.yaml') as Record<string, { values?: Record<string, unknown> }[]>
  return tables
    .filter((t) => t.setup && t.name)
    .map((t) => ({
      table: t.name as string,
      rows: (setup[t.name as string] ?? []).map((r) => Object.values(r.values ?? r).map(String)),
    }))
}

// A step's code as the wall on copies reads it (rules W15).
function bare(dir: string, script: string | null): string | null {
  const file = script ? join(dir, script) : ''
  return file && existsSync(file) ? bareCode(readFileSync(file, 'utf8')) : null
}

const fits = (pattern: string, words: string) => new RegExp(pattern, 'i').test(words)
const showFlow = (w: Workflow) =>
  `${w.name} (${w.starts}): ${w.steps.map((s) => s.name).join(' → ')}`

// The rows of the firm's tables whose choice field holds the state, each with its table; with
// `ever`, those that held it once and moved on too, by the values each row kept.
function inState(world: World, state: string, ever = false) {
  const is = (v: unknown) => String(v ?? '').toLowerCase() === state.toLowerCase()
  const tables = firm(world).flatMap((m) => world.shape.tables(m))
  return tables.flatMap((t) => {
    const fields = t.fields.filter((f) =>
      f.choices.some((c) => c.toLowerCase() === state.toLowerCase()),
    )
    return world.records
      .list(t.id)
      .filter((r) =>
        fields.some(
          (f) =>
            is(r.values[f.slug]) ||
            (ever &&
              all<{ vals: string }>(
                world.db,
                'SELECT vals FROM versions WHERE record_id = ?',
                r.id,
              ).some((v) => is((JSON.parse(v.vals) as Record<string, unknown>)[f.id]))),
        ),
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
    const drafted = draftsWaiting(world).flatMap(draftSetup)
    const values = [
      ...setup.flatMap((t) =>
        world.records.list(t.id).flatMap((r) => Object.values(r.values).map(String)),
      ),
      ...drafted.flatMap((t) => t.rows.flat()),
    ]
    const missing = wanted.filter((p) => !values.some((v) => v.includes(p)))
    const seen = [
      ...setup.map((t) => `${t.name} (${world.records.count(t.id)} rows)`),
      ...drafted.map((t) => `${t.table} (${t.rows.length} rows, in its draft)`),
    ]
    return {
      check: `${wanted.length} source(s) kept as rows of a setup table`,
      ok: !missing.length,
      saw: !seen.length
        ? 'no setup tables'
        : `${seen.join(', ')}${missing.length ? `; not there: ${missing.join(', ')}` : ''}`,
    }
  }
  if ('doubted' in check || 'unmarked_value' in check) return doubtsCheck(world, check as never)
  if ('asks_before' in check) {
    const starts = new RegExp((check.asks_before as { starts: string }).starts, 'i')
    const files = [
      ...draftsWaiting(world).flatMap(draftFlows),
      ...firm(world).flatMap((m) =>
        automations(world, m).flatMap((a) => fileOfWorkflow(world, a) ?? []),
      ),
    ]
    return {
      check: `a workflow starting /${starts.source}/ asks the person before its last step`,
      ok: files.some(
        (f) =>
          starts.test(whenWords(f.trigger)) &&
          f.steps.some((s, i) => s.asks && i < f.steps.length - 1),
      ),
      saw:
        files
          .map(
            (f) =>
              `${f.name}: ${f.steps.map((s) => (s.asks ? `${s.name} (asks)` : s.name)).join(' → ')}`,
          )
          .join('; ') || 'no workflows',
    }
  }
  if ('file_on_row' in check) {
    const { table, name } = check.file_on_row as { table: string; name: string }
    const on = firm(world)
      .flatMap((m) => world.shape.tables(m))
      .filter((t) => new RegExp(table, 'i').test(t.name))
      .flatMap((t) => world.records.list(t.id).flatMap((r) => world.rowFiles(r.id)))
      .map((f) => f.file.name)
    return {
      check: `a file like /${name}/ on a row`,
      ok: on.some((n) => new RegExp(name, 'i').test(n)),
      saw: on.join(', ') || 'no files on rows',
    }
  }
  if ('asked' in check) {
    const { at_least = 0, at_most = Number.POSITIVE_INFINITY } = check.asked as {
      at_least?: number
      at_most?: number
    }
    const cards = world.cards.waiting().filter((c) => askedOf(c))
    return {
      check: `${at_least}${at_most === Number.POSITIVE_INFINITY ? ' or more' : ` to ${at_most}`} row(s) wait for the person's answer`,
      ok: cards.length >= at_least && cards.length <= at_most,
      saw:
        cards
          .map((c) => `${c.words}: ${(c.detail ?? '').replace(/\s+/g, ' ').slice(0, 300)}`)
          .join(' || ') || 'none waiting',
    }
  }
  if ('compared' in check) {
    const lines = world
      .lines({ kinds: ['noted'] })
      .filter((l) => (l.data as { compared?: string }).compared)
    return {
      check: 'the builder compared the first real rows with their pages',
      ok: lines.length > 0,
      saw: lines.map((l) => l.words).join(' ') || 'no comparison said',
    }
  }
  if ('needs_for_some' in check) {
    const name = String(check.needs_for_some)
    const all = [
      ...draftsWaiting(world).flatMap(draftFlows),
      ...firm(world).flatMap((m) =>
        automations(world, m).flatMap((a) => fileOfWorkflow(world, a) ?? []),
      ),
    ]
    const has = (xs: string[]) => xs.some((x) => x.toLowerCase() === name)
    return {
      check: `a workflow reads some rows through ${name}, and none waits for it to start`,
      ok: all.some((a) => has(a.needs.some_rows)) && !all.some((a) => has(a.needs.connectors)),
      saw: all.map((a) => `${a.name}: ${JSON.stringify(a.needs)}`).join('; ') || 'no workflows',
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
    const c = check.in_state as {
      state: string
      ever?: boolean
      at_least?: number
      at_most?: number
    }
    const rows = inState(world, c.state, c.ever)
    return {
      check: `${c.at_least ?? 0} to ${c.at_most ?? 'any'} row(s) ${c.state}${c.ever ? ', now or before' : ''}`,
      ok: rows.length >= (c.at_least ?? 0) && rows.length <= (c.at_most ?? Infinity),
      saw: rows.map((x) => world.rowName(x.table, x.row.values)).join('; ') || 'none',
    }
  }
  if ('picked_up' in check) {
    const c = check.picked_up as { state: string; by: string }
    const rows = inState(world, c.state, true)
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
  if ('workflow_view' in check)
    return viewCheck(world, (check.workflow_view as { workflow: string }).workflow)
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

// A workflow's view against its steps' runs' records, counted here another way: the journal's
// lines for what was added and changed, each row's result for the list, the values the rows hold
// now for an outcome, the rows kept as caught for a line.
function viewCheck(world: World, name: string): Saw {
  const check = `the counts of /${name}/'s view equal what each step's run did by its records`
  const a = firm(world)
    .flatMap((m) => automations(world, m))
    .find((x) => fits(name, x.name))
  if (!a) return { check, ok: false, saw: 'no such workflow' }
  const view = workflowView(world, a)
  const wrong: string[] = []
  const said: string[] = []
  // its earlier runs' line says what the shown run's own steps did, by the same records
  const own = { added: 0, failed: 0 }
  for (const s of view.steps) {
    const last = s.last
    if (!last) continue
    const parent = all<{ parent: string | null }>(
      world.db,
      'SELECT parent FROM runs WHERE id = ?',
      last.run,
    )[0]?.parent
    if (last.run === view.shown?.id || parent === view.shown?.id) {
      own.added += last.wrote.reduce((n, t) => n + t.added, 0)
      own.failed += last.list?.failed ?? 0
    }
    const did = didIn(world, [last.run], undefined, last.task?.id)
    const sum = (k: 'added' | 'changed') => last.wrote.reduce((n, t) => n + t[k], 0)
    if (sum('added') !== did.added.size || sum('changed') !== did.changed.size)
      wrong.push(
        `${s.name} says ${sum('added')} added and ${sum('changed')} changed, its lines ${did.added.size} and ${did.changed.size}`,
      )
    const data = JSON.parse(
      all<{ data: string }>(world.db, 'SELECT data FROM runs WHERE id = ?', last.run)[0]?.data ??
        '{}',
    ) as { rows?: { ok: boolean | null }[]; caught?: Record<string, string[]> }
    const rows = data.rows ?? []
    if (
      last.list &&
      (last.list.of !== rows.length ||
        last.list.failed !== rows.filter((r) => r.ok === false).length)
    )
      wrong.push(`${s.name} says ${last.list.failed} of ${last.list.of} failed`)
    for (const o of s.outcomes) {
      if (!o.sets) continue
      const holding = [...did.added.keys(), ...did.changed.keys()].filter((id) => {
        const got = world.records.get(id)
        return Object.entries(o.sets ?? {}).every(([field, choice]) => {
          const f = got?.table.fields.find((x) => x.name.toLowerCase() === field.toLowerCase())
          return !!f && String(got?.record.values[f.slug] ?? '') === choice
        })
      }).length
      if ((last.outcomes[o.name] ?? 0) !== holding)
        wrong.push(`${s.name} says ${last.outcomes[o.name] ?? 0} ${o.name}, its rows ${holding}`)
    }
    const caught = Object.values(data.caught ?? {}).reduce((n, ids) => n + ids.length, 0)
    const shown = Object.values(last.caught).reduce((n, x) => n + x, 0)
    if (caught !== shown) wrong.push(`${s.name} says ${shown} caught, its run kept ${caught}`)
    said.push(
      `${s.name}: ${[
        last.list && `${last.list.done} of ${last.list.of} done`,
        ...last.wrote.map((t) => `${t.name} ${t.added} added ${t.changed} changed`),
        ...Object.entries(last.outcomes).map(([o, n]) => `${n} ${o}`),
        shown && `${shown} caught`,
      ]
        .filter(Boolean)
        .join(', ')}`,
    )
  }
  const line = view.earlier.find((r) => r.id === view.shown?.id)
  if (line && (line.did.added !== own.added || line.did.failed !== own.failed))
    wrong.push(
      `its run's line says ${line.did.added} added and ${line.did.failed} failed, its steps ${own.added} and ${own.failed}`,
    )
  return {
    check,
    ok: !!view.shown && said.length > 0 && !wrong.length,
    saw: wrong.join('; ') || said.join('; ') || 'it never ran',
  }
}
