// What must fail loudly, and the rules held to their tests (docs/rules.md, R1 to R6). R3 is the
// door-list wall too: every route, tool and plugin call that writes is a door or is named in
// NOT_DOORS with why, and every act a door can do has its driver. R4 is held by review.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { BrowserEngine } from '@alpha/connector-sdk'
import { buildServer } from '../api/server.ts'
import { loadSet } from '../connectors/discover.ts'
import { TOOL_NAMES, worldTools } from '../engine/tools/index.ts'
import { keepAgent } from '../modules/agents.ts'
import { syncAutomations } from '../modules/automations.ts'
import { AutomationRunner } from '../modules/runs/index.ts'
import { backupJob } from '../scheduler/jobs.ts'
import { Scheduler } from '../scheduler/scheduler.ts'
import { CHIEF } from '../world/agents/index.ts'
import { checkRules, pluginCalls, writeRoutes } from './check.ts'
import { DOORS, NOT_DOORS } from './doors.ts'
import { DRIVERS } from './drive.ts'
import { rule } from './rule.ts'
import type { RuleWorld } from './world.ts'

const SRC = join(import.meta.dirname, '..')
const MINUTE = 60_000

// A scheduled job that throws, ticked as the scheduler ticks it, once or more.
async function failing(w: RuleWorld, times: number): Promise<number> {
  const from = w.lastLine()
  const s = new Scheduler(w.world, [
    {
      run: async () => {
        throw new Error('the disk is full')
      },
    },
  ])
  const start = Date.now()
  for (let i = 0; i < times; i++) await s.tick(MINUTE, start + i * MINUTE)
  return from
}

// Two of the Bakery's automations due every hour, First and Second, each ending well.
function twoHourly(w: RuleWorld): AutomationRunner {
  const m = w.world.shape.module('Bakery')
  if (!m) throw new Error('The rule world has no Bakery.')
  writeFileSync(join(m.dir, 'scripts', 'well.js'), "export default async () => ({ words: 'done' })")
  for (const name of ['First', 'Second'])
    writeFileSync(
      join(m.dir, 'workflows', `${name.toLowerCase()}.md`),
      `---\nname: ${name}\ntrigger: { every: hour }\nsteps:\n  - name: ${name}\n    does: ${name}.\n    runs: { script: scripts/well.js }\n---\n${name}.\n`,
    )
  syncAutomations(w.world, m, 'on')
  const runner = new AutomationRunner(w.world, () => ({}) as unknown as BrowserEngine, {
    owner: w.user.id,
  })
  // First's trigger cannot be read
  const due = runner.due.bind(runner)
  runner.due = (a, now) => {
    if (a.name === 'First') throw new Error('its trigger could not be read')
    return due(a, now)
  }
  return runner
}

rule('R1', 'every scheduled job that fails says so', {
  cases: {
    'a job that throws leaves a line saying so': async (w) => {
      const from = await failing(w, 1)
      return w.linesAfter(from).some((l) => /the disk is full/.test(l.words))
    },
    'two failures in a row leave a card on Home': async (w) => {
      const before = w.world.cards.waiting().length
      await failing(w, 2)
      return w.world.cards.waiting().length > before
    },
    'the window hears when that card opens and when it closes': async (w) => {
      let broken = true
      let heard = 0
      const job = {
        name: 'A job',
        cardAfter: 1,
        run: async () => {
          if (broken) throw new Error('no')
        },
      }
      const s = new Scheduler(w.world, [job], { notify: () => heard++ })
      await s.tick(MINUTE, Date.now())
      const opened = heard
      broken = false
      await s.tick(MINUTE, Date.now() + MINUTE)
      return opened === 1 && heard === 2
    },
    'an automation that cannot start says so, and the others still run': async (w) => {
      const runner = twoHourly(w)
      const from = w.lastLine()
      await runner.runDue()
      return (
        w
          .linesAfter(from)
          .some((l) => l.words === 'First could not start: its trigger could not be read') &&
        runner.runs().some((r) => r.words === 'Second: done')
      )
    },
    'an automation that cannot start twice in a row is a card on Home': async (w) => {
      const runner = twoHourly(w)
      const before = w.world.cards.waiting().length
      await runner.runDue()
      await runner.runDue(Date.now() + 2 * 3_600_000)
      return w.world.cards
        .waiting()
        .slice(before)
        .some((c) => /^First could not start 2 times/.test(c.words))
    },
    'the automations’ lane that fails says so at the next tick, and a card after two': async (
      w,
    ) => {
      const runner = new AutomationRunner(w.world, () => ({}) as unknown as BrowserEngine)
      runner.runDue = async () => {
        throw new Error('the automations could not be read')
      }
      const s = new Scheduler(w.world, [
        { name: 'Starting what is scheduled', run: async (now) => runner.startDue(now) },
      ])
      const from = w.lastLine()
      const before = w.world.cards.waiting().length
      const start = Date.now()
      for (let i = 0; i < 3; i++) {
        await s.tick(MINUTE, start + i * MINUTE)
        await runner.lane
      }
      return (
        w.linesAfter(from).some((l) => /the automations could not be read/.test(l.words)) &&
        w.world.cards.waiting().length === before + 1
      )
    },
  },
})

rule('R2', 'a daily backup that failed is a card the same day', {
  cases: {
    'a backup that failed is a card the same day': async (w) => {
      const backups = w.world.paths.backups
      rmSync(backups, { recursive: true, force: true })
      writeFileSync(backups, 'in the way')
      const s = new Scheduler(w.world, [backupJob(w.world, () => undefined)])
      const before = w.world.cards.waiting().length
      await s.tick(MINUTE, Date.now())
      const card = w.world.cards.waiting().length === before + 1
      rmSync(backups, { force: true })
      await s.tick(MINUTE, Date.now() + MINUTE)
      return card && w.world.cards.waiting().length === before
    },
  },
})

// Two agents, and the ask tool as the model calls it, delivering nowhere.
async function asking(w: RuleWorld) {
  const ctx = { actor: { kind: 'alpha' as const }, user: w.user.id }
  for (const n of ['One', 'Two'])
    await keepAgent(w.world, n, { title: n, description: n, instructions: n }, ctx, null)
  w.here.bus = { deliver: () => undefined, stop: () => undefined }
  const entry = worldTools(w.world, w.here).find((t) => t.name === 'ask_agent')
  return (to: string, objective: string) =>
    entry?.handler({ to: [to], objective, known: 'k', answer_wanted: 'a', limits: 'l' })
}

const said = (r: Awaited<ReturnType<Awaited<ReturnType<typeof asking>>>>) =>
  r?.content.map((c) => (c.type === 'text' ? c.text : '')).join('') ?? ''

rule('R6', 'one request makes at most 8 asks and 4 hops, counted by Alpha', {
  cases: {
    'the ninth ask of a request waits for Continue': async (w) => {
      const ask = await asking(w)
      for (let i = 0; i < 8; i++) await ask('One', `question ${i}`)
      const out = said(await ask('Two', 'one more'))
      return (
        /Continue first/.test(out) &&
        w.world.asks.ofRoot('t1').length === 8 &&
        w.world.cards.waiting().some((c) => c.call?.tool === 'ask_more')
      )
    },
    'a chain stops at 4 hops': async (w) => {
      const ask = await asking(w)
      const deep = w.world.asks.add({
        root: 't1',
        user: w.user.id,
        from: CHIEF,
        fromTurn: 't0',
        parent: null,
        to: w.world.agents.byName('One')?.id as string,
        hop: 4,
        brief: { objective: 'deep', known: 'k', answerWanted: 'a', limits: 'l' },
      })
      w.here.current.ask = deep.id
      return /4 steps deep/.test(said(await ask('Two', 'deeper')))
    },
    'the same ask is not made twice in one chain': async (w) => {
      const ask = await asking(w)
      await ask('One', 'Find deals')
      return /already asked/.test(said(await ask('One', 'find   deals')))
    },
  },
})

// What a door or NOT_DOORS names, each a route, `tool <name>` or `plugin <call>`.
const named = new Set([...DOORS.flatMap((d) => d.where), ...Object.keys(NOT_DOORS)])
const missing = (all: string[]) => all.filter((x) => !named.has(x))

rule('R3', 'each rule says how it is held, and every door is listed', {
  cases: {
    'docs/rules.md and the rule tests agree': async () => {
      const { problems } = checkRules()
      if (problems.length) console.error(problems.join('\n'))
      return problems.length === 0
    },
    'every route that writes is a door or says why not': async () => {
      const out = missing(writeRoutes())
      if (out.length) console.error(`Not in core/src/rules/doors.ts: ${out.join(', ')}`)
      return out.length === 0
    },
    'every tool of Alpha’s is a door or says why not': async () => {
      const out = missing(TOOL_NAMES.map((t) => `tool ${t}`))
      if (out.length) console.error(`Not in core/src/rules/doors.ts: ${out.join(', ')}`)
      return out.length === 0
    },
    'every call of the plugin host is a door or says why not': async () => {
      const out = missing(pluginCalls())
      if (out.length) console.error(`Not in core/src/rules/doors.ts: ${out.join(', ')}`)
      return out.length === 0
    },
    'every act a door can do has its driver': async (w) => {
      const out = DOORS.flatMap((d) => {
        const acts = DRIVERS[d.name]?.(w) ?? {}
        return d.can.filter((a) => typeof acts[a] !== 'function').map((a) => `${d.name}: ${a}`)
      })
      if (out.length) console.error(`No driver in core/src/rules/drive.ts for ${out.join(', ')}`)
      return out.length === 0
    },
  },
})

// Where a file loads plugins, the definition aside.
const loads = (text: string) => [...text.matchAll(/(?<!function )\bloadPlugins\(([^)]*)\)/g)]

// Every file under core/src that loads plugins, but the tests and the rule world.
function loaders(dir = SRC): { file: string; text: string }[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name)
    if (e.isDirectory()) return p === import.meta.dirname ? [] : loaders(p)
    if (!e.name.endsWith('.ts') || e.name.endsWith('.test.ts')) return []
    const text = readFileSync(p, 'utf8')
    return loads(text).length ? [{ file: p, text }] : []
  })
}

rule('R5', 'plugins are first-party code in this repository', {
  cases: {
    'the core loads plugins only from this repository’s plugins folder': async () => {
      const all = loaders()
      const astray = all.filter(({ text }) =>
        loads(text).some((m) => m[1]?.trim() !== 'PLUGINS_DIR'),
      )
      if (astray.length)
        console.error(`Loads plugins from elsewhere: ${astray.map((a) => a.file).join(', ')}`)
      return all.length > 0 && astray.length === 0
    },
  },
})

// A refusal the window acts on carries its code, and the window acts on the code, never on the
// words; a connector that did not load is said in words with what to do, never as the system's
// own error.
rule('R8', 'the window acts on a refusal’s code, never its words', {
  cases: {
    'a row that is not there is refused as gone, in words and a code': async (w) => {
      const app = buildServer({
        engine: w.engine,
        user: w.user,
        token: 'rule-token',
        ports: [4700],
      })
      await app.ready()
      const out = await app.inject({
        url: '/api/rows/r_nothere',
        headers: { host: '127.0.0.1:4700', 'x-alpha-token': 'rule-token' },
      })
      const body = out.json() as { problem?: string; code?: string }
      return out.statusCode === 409 && body.code === 'gone' && /not there/.test(body.problem ?? '')
    },
    'no window part reads a refusal’s words to decide what to do': async () => {
      const window = join(SRC, '..', '..', 'window', 'src')
      const reads = (dir: string): string[] =>
        readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
          e.isDirectory()
            ? reads(join(dir, e.name))
            : /\.tsx?$/.test(e.name) && !e.name.includes('.test.')
              ? [join(dir, e.name)]
              : [],
        )
      const found = reads(window).filter((f) =>
        /(?:problem|err\.message|\.message)\??\.(?:includes|startsWith|match)\(/.test(
          readFileSync(f, 'utf8'),
        ),
      )
      if (found.length) console.error(`Reads a refusal's words: ${found.join(', ')}`)
      return found.length === 0
    },
    'a connector that does not load is said in words, never the system’s error': async (w) => {
      // a folder that says it is a connector, whose code is not there
      const dir = join(w.home, 'added')
      mkdirSync(join(dir, 'broken'), { recursive: true })
      writeFileSync(
        join(dir, 'broken', 'package.json'),
        JSON.stringify({ name: 'broken', main: 'gone.js' }),
      )
      const out = await loadSet(dir)
      return (
        out.failed.length === 1 &&
        out.failed.every((f) => !/ENOENT|errno|\//.test(f.why) && f.detail.length > 0)
      )
    },
  },
})
