// A journey's checks on a build (the Module builder redesign, step 0), read from the world, never
// from the model's prose: the newest build's questions, its brief (the card answered with Build it)
// and the parts it holds, its steps (the build task's own) and whether each is ticked, its Ready
// card (answered with Turn it on) and whether it lists every check of the brief, and whether the
// automations of the modules it made are paused or on; what the builder said anywhere in it; and
// a module's tabs on a table, the checks it keeps (tests/) and how many of them fail.
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { automations } from '../modules/automations.ts'
import { builtFrom, hasDraft } from '../modules/build-draft.ts'
import { madeIn } from '../modules/build-view.ts'
import { buildAutomations, draftWorkflows } from '../modules/builds.ts'
import { all } from '../world/db.ts'
import type { World } from '../world/world.ts'
import { cardsOf, cardText, newestBuild } from './build-steps.ts'
import { ModuleState, moduleState } from './module-checks.ts'
import { TravelChecks } from './travel.ts'
import { WorkflowChecks, workflowCheck } from './workflow-checks.ts'

export const BuildChecks = [
  z.object({
    build: z.object({
      questions: z.number().optional(), // at least so many questions before its brief
      // its questions never ask about the solution: none of their words fit this
      never_asks: z.string().optional(),
      brief: z.boolean().optional(), // a brief was raised: a card answered with Build it
      brief_says: z.array(z.string()).optional(), // each a pattern its brief holds
      steps: z.object({ at_least: z.number(), done: z.boolean().optional() }).optional(),
      ready: z.boolean().optional(), // a Ready card was raised: a card answered with Turn it on
      ready_says: z.array(z.string()).optional(), // each a pattern its Ready card holds
      ready_every_check: z.boolean().optional(), // each How we'll know line of the brief on Ready
      automations: z.enum(['paused', 'on']).optional(), // every automation of the modules it made
      says: z.string().optional(), // a pattern something the builder said in it fits
      searched: z.object({ at_least: z.number(), never: z.string().optional() }).optional(),
      made: z.number().optional(), // how many modules the build made (a change makes none)
      workflows: z.number().optional(), // at least so many workflows drawn on its brief
    }),
  }),
  // a module's tabs on a table (or on any of a module's tables): at least so many
  z.object({
    module_tabs: z.object({
      table: z.string().optional(),
      module: z.string().optional(),
      at_least: z.number(),
    }),
  }),
  // the checks a module keeps (tests/): so many, and so many failing when it last ran them
  z.object({
    module_tests: z.object({
      module: z.string(),
      count: z.number().optional(),
      failing: z.number().optional(),
      failed_once: z.boolean().optional(), // a run of them found one failing, since the start
    }),
  }),
  // a table whose name fits a pattern: so many of them (at least one when no count)
  z.object({ table_like: z.object({ matches: z.string(), count: z.number().optional() }) }),
  // a module made here as a whole: what it reads, a tab, documents, rules, its check and tests
  z.object({ module_state: ModuleState }),
  // the buttons on a table's rows a module keeps (its automations with a row's trigger, as Alpha
  // took them in through keep): so many, each on or paused as said
  z.object({
    module_buttons: z.object({
      module: z.string(),
      count: z.number(),
      state: z.enum(['on', 'paused']).optional(),
    }),
  }),
  ...WorkflowChecks, // workflows, their sources and runs (workflow-checks.ts)
  ...TravelChecks, // a module that travels to another Alpha (travel-steps.ts)
] as const

type Saw = { check: string; ok: boolean; saw: string }
const brief = /^build it$/i
const ready = /^turn it on$/i
// today's playback card, which the brief replaces: not a question about the work
const playback = /^yes, that.s it$/i

// The lines of a card under its How we'll know it works, as the brief lists its checks.
const checksIn = (text: string) =>
  (text.split(/how we.ll know[^\n]*\n/i)[1] ?? '')
    .split('\n')
    .map((l) => l.replace(/^\s*[-•*\d.)]+\s*/, '').trim())
    .filter(Boolean)
    .slice(0, 20)

export async function buildCheck(check: object, world: World): Promise<Saw | null> {
  const flow = workflowCheck(check, world)
  if (flow) return flow
  if ('module_state' in check)
    return moduleState(check.module_state as Parameters<typeof moduleState>[0], world)
  if ('module_buttons' in check) {
    const c = check.module_buttons as { module: string; count: number; state?: 'on' | 'paused' }
    const m = world.shape.module(c.module)
    const buttons = m
      ? automations(world, m.id).filter((a) =>
          (Array.isArray(a.trigger) ? a.trigger : [a.trigger]).some((t) => t && 'row' in t),
        )
      : []
    return {
      check: `${c.module} keeps ${c.count} button(s) on its rows${c.state ? `, ${c.state}` : ''}`,
      ok: buttons.length === c.count && (!c.state || buttons.every((b) => b.state === c.state)),
      saw: m
        ? buttons.map((b) => `${b.name} (${b.state})`).join(', ') || 'none kept'
        : `no module ${c.module}`,
    }
  }
  if ('module_tabs' in check) {
    const c = check.module_tabs as { table?: string; module?: string; at_least: number }
    const m = c.module ? world.shape.module(c.module) : undefined
    const tables = c.table
      ? [world.shape.table(c.table)].filter((x) => !!x)
      : m
        ? world.shape.tables(m.id)
        : []
    // the tabs a module lists, wherever they sit; or those on a table, whoever lists them
    const tabs =
      m && !c.table
        ? all<{ title: string }>(world.db, 'SELECT title FROM tabs WHERE module_id = ?', m.id)
        : tables.flatMap((t) =>
            t
              ? all<{ title: string }>(world.db, 'SELECT title FROM tabs WHERE table_id = ?', t.id)
              : [],
          )
    const where = c.table ?? `${c.module}'s list`
    return {
      check: `at least ${c.at_least} tab(s) on ${where}`,
      ok: tabs.length >= c.at_least,
      saw: tables.length ? tabs.map((x) => x.title).join(', ') || 'no tabs' : `no ${where}`,
    }
  }
  if ('module_tests' in check) {
    const c = check.module_tests as {
      module: string
      count?: number
      failing?: number
      failed_once?: boolean
    }
    const m = world.shape.module(c.module)
    const dir = m ? join(m.dir, 'tests') : ''
    const tests = dir && existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.yaml')) : []
    // what each run of the module's checks found, newest first, as the core keeps it (step 4)
    const runs = all<{ data: string }>(
      world.db,
      "SELECT data FROM journal WHERE kind = 'checks_ran' AND module_id = ? ORDER BY id DESC",
      m?.id ?? '',
    ).map((r) => ((JSON.parse(r.data) as { failed?: unknown[] }).failed ?? []).length)
    const failing = runs[0] ?? null
    const once = runs.some((n) => n > 0)
    return {
      check: `${c.module} keeps ${c.count ?? 'its'} check(s)${c.failing === undefined ? '' : `, ${c.failing} failing`}${c.failed_once ? ', one found failing after a change' : ''}`,
      ok:
        !!m &&
        (c.count === undefined || tests.length === c.count) &&
        (c.failing === undefined || failing === c.failing) &&
        (c.failed_once === undefined || once === c.failed_once),
      saw: m
        ? `${tests.length}: ${tests.join(', ') || 'none'}; ${failing === null ? 'never run' : `${failing} failing`}`
        : `no module ${c.module}`,
    }
  }
  if ('table_like' in check) {
    const c = check.table_like as { matches: string; count?: number }
    const names = world.shape
      .tables()
      .map((t) => t.name)
      .filter((n) => new RegExp(c.matches, 'i').test(n))
    return {
      check: `${c.count ?? 'a'} table(s) named like /${c.matches}/`,
      ok: c.count === undefined ? names.length > 0 : names.length === c.count,
      saw:
        world.shape
          .tables()
          .map((t) => t.name)
          .join(', ') || 'no tables',
    }
  }
  if (!('build' in check)) return null
  const c = check.build as z.infer<(typeof BuildChecks)[0]>['build']
  const task = newestBuild(world)
  if (!task) return { check: 'a build', ok: false, saw: 'no build was made' }
  const cards = cardsOf(world, task.id)
  const theBrief = cards.find((x) => x.options.some((o) => brief.test(o)))
  const theReady = cards.find((x) => x.options.some((o) => ready.test(o)))
  const out: Saw[] = []
  const add = (what: string, ok: boolean, saw: string) => out.push({ check: what, ok, saw })
  const asked = cards.filter(
    (x) =>
      x.kind === 'question' &&
      x !== theBrief &&
      x !== theReady &&
      !x.options.some((o) => playback.test(o)),
  )
  const before = theBrief ? asked.filter((x) => x.createdAt <= theBrief.createdAt) : asked
  if (c.questions !== undefined)
    add(
      `at least ${c.questions} question(s) before the brief`,
      before.length >= c.questions,
      before.map((x) => `“${x.words}”`).join('; ') || 'none',
    )
  if (c.never_asks) {
    const re = new RegExp(c.never_asks, 'i')
    const hit = before.filter((x) => re.test(`${x.words}\n${x.options.join('\n')}`))
    add(
      `no question asks about /${c.never_asks}/`,
      !hit.length,
      hit.map((x) => `“${x.words}”`).join('; ') || 'none did',
    )
  }
  if (c.brief !== undefined)
    add(
      c.brief ? 'a brief answered with Build it' : 'no brief',
      !!theBrief === c.brief,
      theBrief
        ? `“${theBrief.words}”`
        : `none; its cards: ${cards.map((x) => `“${x.words}” (${x.options.join(' / ')})`).join('; ') || 'none'}`,
    )
  for (const p of c.brief_says ?? [])
    add(
      `the brief says /${p}/`,
      !!theBrief && new RegExp(p, 'i').test(cardText(theBrief)),
      theBrief ? cardText(theBrief).replace(/\s+/g, ' ').slice(0, 400) : 'no brief',
    )
  if (c.steps) {
    const steps = world.tasks.list().filter((t) => t.parent === task.id)
    const open = steps.filter((t) => t.state !== 'done')
    add(
      `at least ${c.steps.at_least} step(s) in the build${c.steps.done ? ', each ticked' : ''}`,
      steps.length >= c.steps.at_least && (!c.steps.done || !open.length),
      steps.map((t) => `${t.title} (${t.state})`).join('; ') || 'no steps',
    )
  }
  if (c.ready !== undefined)
    add(
      c.ready ? 'a Ready card answered with Turn it on' : 'no Ready card',
      !!theReady === c.ready,
      theReady ? `“${theReady.words}”` : 'none',
    )
  for (const p of c.ready_says ?? [])
    add(
      `the Ready card says /${p}/`,
      !!theReady && new RegExp(p, 'i').test(cardText(theReady)),
      theReady ? cardText(theReady).replace(/\s+/g, ' ').slice(0, 400) : 'no Ready card',
    )
  if (c.ready_every_check) {
    // the brief's own lines, under its heading: never the answers beneath them
    const wanted = theBrief ? checksIn(theBrief.detail ?? cardText(theBrief)) : []
    const on = theReady ? cardText(theReady).toLowerCase() : ''
    const missing = wanted.filter((l) => !on.includes(l.toLowerCase().slice(0, 30)))
    add(
      "every How we'll know line of the brief is on the Ready card",
      wanted.length > 0 && !!theReady && !missing.length,
      !theBrief || !theReady
        ? `${theBrief ? '' : 'no brief '}${theReady ? '' : 'no Ready card'}`.trim()
        : missing.length
          ? `missing: ${missing.join('; ')}`
          : `${wanted.length} line(s), all there`,
    )
  }
  if (c.automations) {
    const made = all<{ id: string }>(
      world.db,
      'SELECT id FROM modules WHERE created_at >= ? AND kit IS NULL',
      task.createdAt,
    )
    // a build in its draft: nothing of it is in the world, so its workflows wait as paused does;
    // once its draft is in, those of the module it became
    const waiting = hasDraft(world, task.id) && !builtFrom(world, task.id)
    const list = waiting
      ? draftWorkflows(world, task.id).map((f) => ({ name: f.name, state: 'paused' as const }))
      : [
          ...new Map(
            [
              ...made.flatMap((m) => automations(world, m.id)),
              ...buildAutomations(world, task.id),
            ].map((a) => [a.id, a]),
          ).values(),
        ]
    add(
      `the automations of what it built are ${c.automations}`,
      list.length > 0 && list.every((a) => a.state === c.automations),
      list.map((a) => `${a.name} (${a.state}${waiting ? ', in its draft' : ''})`).join(', ') ||
        'no automations',
    )
  }
  if (c.workflows !== undefined) {
    const drawn = (theBrief?.call?.input as { workflows?: unknown[] } | undefined)?.workflows ?? []
    add(
      `at least ${c.workflows} workflow(s) drawn on the brief`,
      drawn.length >= c.workflows,
      theBrief ? `${drawn.length}` : 'no brief',
    )
  }
  if (c.made !== undefined) {
    const made = madeIn(world, task.id)
    add(
      `the build made ${c.made} module(s)`,
      made.length === c.made,
      made.map((m) => m.name).join(', ') || 'none',
    )
  }
  if (c.says) {
    const re = new RegExp(c.says, 'i')
    const words = [
      ...world
        .lines({ turnPrefix: `task:${task.id}:`, kinds: ['replied'], limit: 400 })
        .map((l) => l.words),
      ...cards.map(cardText),
    ]
    add(
      `the builder says /${c.says}/`,
      words.some((w) => re.test(w)),
      words.join(' | ').replace(/\s+/g, ' ').slice(0, 1500) || 'nothing',
    )
  }
  if (c.searched) {
    const s = c.searched
    const queries = world
      .lines({ turnPrefix: `task:${task.id}:`, kinds: ['call'], limit: 400 })
      .map((l) => l.data as { tool?: string; input?: { query?: unknown } })
      .filter((d) => d.tool === 'WebSearch')
      .map((d) => String(d.input?.query ?? ''))
    const leaked = s.never ? queries.filter((q) => new RegExp(s.never as string, 'i').test(q)) : []
    add(
      `at least ${s.at_least} web search(es)${s.never ? `, none holding /${s.never}/` : ''}`,
      queries.length >= s.at_least && !leaked.length,
      queries.map((q) => `“${q}”`).join('; ') || 'none',
    )
  }
  return {
    check: out.map((o) => o.check).join('; ') || 'the build',
    ok: out.every((o) => o.ok),
    saw: out.map((o) => `${o.ok ? '' : '✗ '}${o.saw}`).join(' || ') || 'nothing asked',
  }
}
