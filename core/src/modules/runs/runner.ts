// The automation runner: an automation's script run in its sandbox, serving its module. A run is
// a row; its steps are journal lines carrying its id; it reaches the person's stream only as a
// card. The runner's pieces are the files beside this one: the walls, what a script may reach,
// the `alpha` it is handed, what is due.

import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import type { BrowserEngine } from '@alpha/connector-sdk'
import type { Trigger } from '@alpha/kit-sdk'
import { askModel } from '../../engine/ask.ts'
import type { Ask } from '../../files/reading.ts'
import { runScript, type ScriptRun } from '../../scripts/run.ts'
import { CHIEF, CHIEF_CARD } from '../../world/agents/index.ts'
import { all, run as exec, json, newId, now, one, parse } from '../../world/db.ts'
import { Refused } from '../../world/kinds.ts'
import type { RunReads } from '../../world/tabs/reads.ts'
import type { World } from '../../world/world.ts'
import { type Automation, type AutomationFile, automations, type Runs } from '../automations.ts'
import type { Drafts } from '../drafts.ts'
import { Reviews } from '../reviews.ts'
import { inScripts } from '../scripts.ts'
import * as apiOf from './api.ts'
import * as dueOf from './due.ts'
import { judgeLines } from './judge-lines.ts'
import { makeTabs } from './makes.ts'
import * as reachOf from './reach.ts'
import {
  type ConnectionReads,
  type Filed,
  type RunFor,
  type RunOutcome,
  type RunPlace,
  type RunRow,
  type RunRowDb,
  toRun,
} from './types.ts'
import { wake } from './wake.ts'
import * as wallsOf from './walls.ts'
import { unmetNeeds, type Walls } from './walls.ts'

// The calls a tab's fingerprint covers: its module's rows, read by what they hold (rows.one,
// rows.list), and calls that read nothing (words writes from what it is handed; log, tell).
const FINGERPRINTED = new Set(['rows.one', 'rows.list', 'words', 'log', 'tell'])

export class AutomationRunner {
  world: World
  engine: () => BrowserEngine
  running = new Map<string, AbortController>()
  notify: () => void
  owner: string | null
  ask: Ask
  judgeAsk: Ask
  linesAsk: Ask // the model judging a module's judged lines on its rows (judge-lines.ts)
  writeAsk: Ask // the model writing a tab's words (kit API 6's words)
  tokens = new Map<string, number>() // a run's model tokens, while it runs
  // what a tab's maker read, by its run, for the tab's fingerprint (tabs on every row, call 27)
  reads = new Map<string, RunReads>()
  budgetSaid = new Map<string, number>() // when an automation's runs budget was last said
  // the automations' own lane: the minute tick starts the due runs and goes on; while they
  // run, the next tick leaves them alone, so reminders and the backup keep the minute
  lane: Promise<void> | null = null
  private dueFailed: Error | null = null // the due runs that failed, said at the next start
  failures = new Map<string, number>() // an automation's runs that did not finish, in a row
  held = new Map<string, string>() // automations waiting on a Try again card, by the card's id
  drafts: Drafts | null = null // an automation's drafts, sent from the person's mail on their yes
  connections: ConnectionReads | null = null // reads through a connection, for a kit that uses it
  give: ((by: string, task: string) => void) | null = null // a task handed to its agent
  readonly reviews: Reviews // rows an automation puts to the person, on a card

  constructor(
    world: World,
    engine: () => BrowserEngine,
    options: {
      notify?: () => void
      owner?: string | null
      ask?: Ask // the model reading a document
      judge?: Ask // the model sorting items into the person's groups
      judgeLines?: Ask // the model judging rows against the lines Alpha judges
      write?: Ask // the model writing a tab's words
    } = {},
  ) {
    this.world = world
    this.engine = engine
    this.notify = options.notify ?? (() => {})
    this.owner = options.owner ?? null
    this.ask = options.ask ?? askModel(world.paths.dir)
    this.judgeAsk = options.judge ?? options.ask ?? askModel(world.paths.dir, 'judging')
    this.linesAsk = options.judgeLines ?? askModel(world.paths.dir, 'judgingLines')
    this.writeAsk = options.write ?? options.ask ?? askModel(world.paths.dir, 'writing')
    this.reviews = new Reviews(world, this.owner)
    this.endOrphans()
  }

  // The rest of the runner lives in the files beside this one, each a function of it.

  reach(module: RunPlace, url: string, runId: string, who: RunFor): void {
    reachOf.reach(this, module, url, runId, who)
  }

  wantsSignIn(
    module: RunPlace,
    url: string,
    label: string,
    runId: string,
    automationId: string | null,
    who: RunFor,
  ): void {
    reachOf.wantsSignIn(this, module, url, label, runId, automationId, who)
  }

  async browse<T>(
    module: RunPlace,
    url: string,
    label: string,
    runId: string,
    automationId: string | null,
    who: RunFor,
    read: () => Promise<T>,
  ): Promise<T> {
    return reachOf.browse(this, module, url, label, runId, automationId, who, read)
  }

  api(
    module: RunPlace,
    label: string,
    runId: string,
    who: RunFor,
    automationId: string | null,
    walls: Walls | null = null,
  ) {
    const calls = apiOf.api(this, module, label, runId, who, automationId, walls)
    // a call Alpha cannot fingerprint (a connection, a document, the web) is noted for the run, so a
    // tab it made is never skipped or said to be unchanged
    return Object.fromEntries(
      Object.entries(calls).map(([name, call]) => [
        name,
        FINGERPRINTED.has(name)
          ? call
          : (p: Record<string, unknown>) => {
              const r = this.reads.get(runId)
              if (r && !r.untracked.includes(name)) r.untracked.push(name)
              return (call as (p: Record<string, unknown>) => unknown)(p)
            },
      ]),
    ) as typeof calls
  }

  fileOf(automationId: string, module: RunPlace): AutomationFile | null {
    return wallsOf.fileOf(this, automationId, module)
  }

  wallsFor(module: RunPlace, file: AutomationFile): Walls {
    return wallsOf.wallsFor(this, module, file)
  }

  wallsForTry(module: RunPlace): Walls {
    return wallsOf.wallsForTry(this, module)
  }

  overRuns(a: Automation, file: AutomationFile, nowMs: number): boolean {
    return wallsOf.overRuns(this, a, file, nowMs)
  }

  async runDue(nowMs = Date.now()): Promise<void> {
    return dueOf.runDue(this, nowMs)
  }
  // The due runs started in the automations' own lane: back at once, the runs going on behind. A
  // lane that failed is thrown at the next start, so the scheduler says so (R1).
  startDue(nowMs = Date.now()): void {
    if (this.lane) return
    const failed = this.dueFailed
    this.dueFailed = null
    this.lane = this.runDue(nowMs)
      .catch((err) => this.failedDue(err))
      .finally(() => {
        this.lane = null
      })
    if (failed) throw failed
  }
  // The due runs that failed (in the lane, or started by a change), kept for the next start.
  failedDue(err: unknown): void {
    this.dueFailed = err instanceof Error ? err : new Error(String(err))
  }
  // The person's Try again on the card: one more run now, the count reset.
  async retry(automationId: string, who: RunFor): Promise<RunOutcome> {
    const a = automations(this.world).find((x) => x.id === automationId)
    if (!a) throw new Refused('That automation is not there any more.')
    this.failures.delete(a.id)
    this.held.delete(a.id)
    return this.runAutomation(a, who, {}, { asked: true })
  }
  // The person's Leave it: what the automation was handed is left behind, as if it had run.
  leave(automationId: string, cursor: string | null): void {
    this.failures.delete(automationId)
    this.held.delete(automationId)
    exec(
      this.world.db,
      'UPDATE automations SET cursor = coalesce(?, cursor), last_run_at = ? WHERE id = ?',
      cursor,
      now(),
      automationId,
    )
  }

  due(a: Automation, nowMs: number): false | { filed?: Filed[] } {
    return dueOf.due(this, a, nowMs)
  }

  isDue(a: Automation, nowMs: number): boolean | { filed: Filed[] } {
    return dueOf.isDue(this, a, nowMs)
  }

  isDueBy(a: Automation, t: Trigger, nowMs: number, seen: number): boolean | { filed: Filed[] } {
    return dueOf.isDueBy(this, a, t, nowMs, seen)
  }
  // One script of a module, run now: an automation's, or a skill's when trying it out.
  async runScript(
    module: RunPlace,
    script: string,
    input: unknown,
    label: string,
    automationId: string | null,
    who: RunFor = { user: null, turn: null },
    runId: string = newId('n'), // given by a tab's make, which keeps what the run reads under it
  ): Promise<RunOutcome> {
    const path = resolve(module.dir, script)
    if (!path.startsWith(`${module.dir}/`) || !existsSync(path))
      throw new Refused(`${module.name} has no script ${script}.`)
    // a module's code is its scripts; an agent's own check runs from its folder
    if (module.id && !inScripts(script))
      throw new Refused(
        `${script} is not one of ${module.name}'s scripts, which are kept under scripts/.`,
      )
    // an automation's run keeps to its file: what it touches, reads and may do, within its budget; a
    // try from the chat keeps to its module
    const file = automationId ? this.fileOf(automationId, module) : null
    const walls = file
      ? this.wallsFor(module, file)
      : automationId
        ? null
        : this.wallsForTry(module)
    exec(
      this.world.db,
      "INSERT INTO runs (id, automation_id, module_id, started_at, state) VALUES (?, ?, ?, ?, 'running')",
      runId,
      automationId,
      module.id,
      now(),
    )
    const missing = file ? unmetNeeds(this.world, file) : []
    if (missing.length) {
      const words = `${label} did not run: it needs ${missing.join(' and ')}.`
      exec(
        this.world.db,
        'UPDATE runs SET ended_at = ?, state = ?, words = ?, data = ? WHERE id = ?',
        now(),
        'failed',
        words,
        json({ skipped: true }),
        runId,
      )
      this.world.line({
        actor: { kind: 'automation', id: label },
        kind: 'run_ended',
        words,
        data: { state: 'failed', skipped: true },
        run: runId,
        module: module.id,
      })
      this.notify()
      return { id: runId, state: 'failed', words, result: null }
    }
    this.world.line({
      actor: { kind: 'automation', id: label },
      kind: 'run_started',
      words: `${label} started.`,
      run: runId,
      module: module.id,
    })
    this.notify()
    const stop = new AbortController()
    this.running.set(runId, stop)
    // the minutes of its budget: past them the script is killed and the run says so
    let overBudget = false
    const minutes = file?.budget.minutes ?? null
    const timer =
      minutes !== null
        ? setTimeout(() => {
            overBudget = true
            stop.abort()
          }, minutes * 60_000)
        : null
    let out: ScriptRun
    try {
      out = await runScript({
        script: path,
        moduleDir: module.box ?? module.dir,
        input,
        api: this.api(module, label, runId, who, automationId, walls),
        signal: stop.signal,
      })
    } catch (err) {
      // a throw before or around the script (the sandbox not starting, a folder gone) ends the
      // run as failed, never leaves it running
      out = {
        result: null,
        error: err instanceof Error ? err.message : String(err),
        stderr: '',
        stopped: false,
      }
    } finally {
      if (timer) clearTimeout(timer)
      this.running.delete(runId)
    }
    const state: RunOutcome['state'] = out.stopped ? 'stopped' : out.error ? 'failed' : 'ok'
    const said =
      out.result && typeof out.result === 'object' && 'words' in out.result
        ? String((out.result as { words: unknown }).words)
        : null
    const words =
      state === 'stopped'
        ? overBudget
          ? `${label} was stopped at ${minutes} minute${minutes === 1 ? '' : 's'}, its budget.`
          : `${label} was stopped.`
        : out.error
          ? `${label} did not finish: ${out.error}`
          : said
            ? `${label}: ${said}`
            : `${label} finished.`
    const tokens = this.tokens.get(runId) ?? null
    this.tokens.delete(runId)
    exec(
      this.world.db,
      'UPDATE runs SET ended_at = ?, state = ?, words = ?, data = ? WHERE id = ?',
      now(),
      state,
      words,
      json({ result: out.result, stderr: out.stderr.slice(-4000), tokens }),
      runId,
    )
    // a run that did not finish leaves the automation due, so it is tried again
    if (automationId && state === 'ok')
      exec(
        this.world.db,
        'UPDATE automations SET last_run_at = ? WHERE id = ?',
        now(),
        automationId,
      )
    this.world.line({
      actor: { kind: 'automation', id: label },
      kind: 'run_ended',
      words,
      data: { state },
      run: runId,
      module: module.id,
    })
    this.notify()
    return { id: runId, state, words, result: out.result }
  }

  // One run of an automation at a time, whoever asks (two could send the same email twice); a paused
  // automation runs only when the person asked for it now (Run now, the desk's run), never on its own
  // or on a follow-up.
  // Why an automation cannot run now, as a refusal: asked before a run starts (Run now says it at
  // once), and again by the run itself.
  refuseRun(automation: Automation, options: { asked?: boolean } = {}): RunPlace {
    const module = this.placeOf(automation)
    if (!module) throw new Refused('That automation’s module is not there.')
    if (this.world.tasks.openOfAutomation(automation.id))
      throw new Refused(
        `${automation.name} is still on its last run; it runs again when that one is finished.`,
      )
    if (
      one(
        this.world.db,
        "SELECT 1 FROM runs WHERE automation_id = ? AND state = 'running'",
        automation.id,
      )
    )
      throw new Refused(
        `${automation.name} is busy with another run; it runs again when that one ends.`,
      )
    if (automation.state !== 'on' && !options.asked)
      throw new Refused(
        `${automation.name} is paused; turn it on in Settings, or run it now yourself.`,
      )
    return module
  }

  async runAutomation(
    automation: Automation,
    who?: RunFor,
    given: object = {},
    options: { asked?: boolean } = {},
  ): Promise<RunOutcome> {
    const module = this.refuseRun(automation, options)
    if (automation.agent) return wake(this, automation, module, who, given, options)
    // a tab it makes, row by row (tabs on every row, call 26)
    const file = this.fileOf(automation.id, module)
    if (file?.makes) return makeTabs(this, automation, module, file.makes, file.budget.minutes, who)
    const runs = automation.runs as Runs
    // what became of its drafts since its last run
    const decided =
      this.drafts?.outcomes(automation.name, module.id as string, automation.lastRunAt) ?? []
    // the lines Alpha judges, judged first where anything changed, for the script to read; a
    // judging that fails is said, and the script runs on with the verdicts it has
    if (module.id)
      await judgeLines(this.world, module.id, this.linesAsk, {
        actor: { kind: 'automation', id: automation.name },
        user: who?.user ?? null,
      }).catch((err) =>
        this.world.line({
          actor: { kind: 'automation', id: automation.name },
          kind: 'judging_failed',
          words: `Alpha could not judge ${module.name}'s judged lines: ${err instanceof Error ? err.message : String(err)}`,
          data: { module: module.id },
          user: who?.user ?? null,
        }),
      )
    return this.runScript(
      module,
      runs.script,
      {
        ...(runs.input ?? {}),
        ...given,
        ...(decided.length ? { decided } : {}),
        // when it last ran, so it can look at what is new since
        lastRun: automation.lastRunAt,
      },
      automation.name,
      automation.id,
      who,
    )
  }

  // Where an automation's script runs from: its module, or its agent's folder.
  placeOf(s: Automation): RunPlace | null {
    if (s.module) return this.world.shape.module(s.module) ?? null
    if (!s.agent) return null
    const name = s.agent === CHIEF ? CHIEF_CARD.name : this.world.agents.get(s.agent)?.name
    if (!name) return null
    const dir = this.world.agents.dirOf(s.agent)
    return { id: null, name, dir, ...(s.runs ? { box: dirname(join(dir, s.runs.script)) } : {}) }
  }

  // A run with no script of its own, already over: its automation woke the agent straight away.
  openRun(s: Automation, words: string): string {
    const id = newId('n')
    const at = now()
    exec(
      this.world.db,
      "INSERT INTO runs (id, automation_id, module_id, started_at, ended_at, state, words) VALUES (?, ?, ?, ?, ?, 'ok', ?)",
      id,
      s.id,
      s.module,
      at,
      at,
      words,
    )
    exec(this.world.db, 'UPDATE automations SET last_run_at = ? WHERE id = ?', at, s.id)
    return id
  }

  // What a finished run came to: its words and a little more in its row.
  noteRun(id: string, words: string, data: Record<string, unknown>, state?: 'failed'): void {
    const was = one<RunRowDb>(this.world.db, 'SELECT * FROM runs WHERE id = ?', id)
    exec(
      this.world.db,
      'UPDATE runs SET words = ?, data = ?, state = coalesce(?, state) WHERE id = ?',
      words,
      json({ ...parse<Record<string, unknown>>(was?.data ?? '{}', {}), ...data }),
      state ?? null,
      id,
    )
    this.notify()
  }

  // A run stopped by the person: the one running here is told; a row left running by a core
  // that stopped (nothing runs it now) is ended as stopped, so Stop always does what it says.
  stop(runId: string): boolean {
    const c = this.running.get(runId)
    if (c) {
      c.abort()
      return true
    }
    const row = this.runs(1000).find((r) => r.id === runId && r.state === 'running')
    if (!row) return false
    this.end(row, 'stopped', `${this.labelOf(row)} was stopped.`)
    return true
  }

  // The runs a core that stopped left running (a crash, a restore): nothing runs them now, so
  // each ends as failed with its words, at the next start, rather than showing as running for ever.
  private endOrphans(): void {
    for (const row of this.runs(1000).filter((r) => r.state === 'running'))
      this.end(row, 'failed', `${this.labelOf(row)} was cut short when the core stopped.`)
  }

  private labelOf(row: RunRow): string {
    const a = row.automation
      ? all<{ name: string }>(
          this.world.db,
          'SELECT name FROM automations WHERE id = ?',
          row.automation,
        )[0]
      : undefined
    return a?.name ?? 'A try'
  }

  private end(row: RunRow, state: 'failed' | 'stopped', words: string): void {
    exec(
      this.world.db,
      'UPDATE runs SET ended_at = ?, state = ?, words = ? WHERE id = ? AND state = ?',
      now(),
      state,
      words,
      row.id,
      'running',
    )
    this.world.line({
      actor: { kind: 'automation', id: this.labelOf(row) },
      kind: 'run_ended',
      words,
      data: { state },
      run: row.id,
      module: row.module,
    })
    this.notify()
  }

  runsOf(automation: string, limit: number): RunRow[] {
    return all<RunRowDb>(
      this.world.db,
      'SELECT * FROM runs WHERE automation_id = ? ORDER BY started_at DESC LIMIT ?',
      automation,
      limit,
    ).map(toRun)
  }

  runs(limit = 50): RunRow[] {
    return all<RunRowDb>(
      this.world.db,
      'SELECT * FROM runs ORDER BY started_at DESC LIMIT ?',
      limit,
    ).map(toRun)
  }
}
