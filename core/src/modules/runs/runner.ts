// The automation runner: an automation's script run in its sandbox, serving its module. A run is
// a row; its steps are journal lines carrying its id; it reaches the person's stream only as a
// card. Its pieces are beside it: the walls, what a script may reach and is handed, what is due.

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
import {
  type Automation,
  type AutomationFile,
  automations,
  isWorkflowFile,
  scriptOfOne,
} from '../automations.ts'
import type { Drafts } from '../drafts.ts'
import { Reviews } from '../reviews.ts'
import { inScripts } from '../scripts.ts'
import * as rowsOf from './alone.ts'
import * as apiOf from './api.ts'
import * as dueOf from './due.ts'
import { doneCounting, listed } from './progress.ts'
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
import { lastRunOf, type RunOptions, runWorkflow } from './workflow.ts'

// The calls a tab's fingerprint covers: its module's rows, read by what they hold (rows.one, rows.list),
// and calls that read nothing (words writes from what it is handed; log, tell).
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
  lookAsk: Ask | null // the model looking over what a run read off pages (look-over.ts)
  writeAsk: Ask // the model writing a tab's words (kit API 6's words)
  tokens = new Map<string, number>() // a run's model tokens, while it runs
  reads = new Map<string, RunReads>() // what a tab's maker read, by its run (tabs on every row, 27)
  budgetSaid = new Map<string, number>() // when an automation's runs budget was last said
  // the automations' own lane: the minute tick starts the due runs and goes on; while they run, the
  // next tick leaves them alone, so reminders and the backup keep the minute
  lane: Promise<void> | null = null
  private dueFailed: Error | null = null // the due runs that failed, said at the next start
  failures = new Map<string, number>() // an automation's runs that did not finish, in a row
  held = new Map<string, string>() // automations waiting on a Try again card, by the card's id
  drafts: Drafts | null = null // an automation's drafts, sent from the person's mail on their yes
  connections: ConnectionReads | null = null // reads through a connection, for a kit that uses it
  give: ((by: string, task: string) => void) | null = null // a task handed to its agent
  readonly wakesNobody: boolean = false // a try: an agent it would wake is said, never woken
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
      lookOver?: Ask // the model looking over what came in; without it only code looks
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
    this.lookAsk = options.lookOver ?? null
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

  wallsFor(module: RunPlace, file: AutomationFile, step: string | null = null): Walls {
    return wallsOf.wallsFor(this, module, file, step)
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
    // a workflow that stopped at a step goes on from that step (rules W6)
    const last = lastRunOf(this.world, a.id)
    const from =
      last && last.kept.at !== undefined && !last.kept.waiting && last.state !== 'ok'
        ? { from: { run: last.id, step: last.kept.at } }
        : {}
    return this.runAutomation(a, who, {}, { asked: true, ...from })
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
    // a workflow's step: the run it belongs to, its name, the rows of a list it works one by one,
    // and the moment its workflow's minutes end
    step: { parent?: string | null; name?: string | null; each?: unknown[]; until?: number } = {},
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
      ? this.wallsFor(module, file, step.name ?? null)
      : automationId
        ? null
        : this.wallsForTry(module)
    exec(
      this.world.db,
      "INSERT INTO runs (id, automation_id, module_id, started_at, state, parent, step) VALUES (?, ?, ?, ?, 'running', ?, ?)",
      runId,
      automationId,
      module.id,
      now(),
      step.parent ?? null,
      step.name ?? null,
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
    // the minutes of its budget: past them the script is killed and the run says so; a workflow's
    // step has what is left of its workflow's
    let overBudget = false
    const minutes = file?.budget.minutes ?? null
    const ms =
      step.until !== undefined
        ? step.until - Date.now()
        : minutes !== null
          ? minutes * 60_000
          : null
    const timer =
      ms !== null
        ? setTimeout(
            () => {
              overBudget = true
              stop.abort()
            },
            Math.max(0, ms),
          )
        : null
    let out: ScriptRun
    try {
      out = await runScript({
        script: path,
        moduleDir: module.box ?? module.dir,
        input,
        ...listed(runId, step.each, this.notify),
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
      doneCounting(runId)
    }
    // a list stopped at its minutes did what it reached: the rest carry on to the next run
    const state: RunOutcome['state'] =
      out.stopped && !(overBudget && out.each?.length)
        ? 'stopped'
        : out.error && !out.stopped
          ? 'failed'
          : 'ok'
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
    // a run that did not finish leaves the automation due, so it is tried again; a step's run
    // leaves that to its workflow's
    if (automationId && state === 'ok' && !step.parent)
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
    const each = out.each ? { each: out.each, cut: overBudget } : {}
    return { id: runId, state, words, result: out.result, ...each }
  }

  // One run of an automation at a time, whoever asks (two could send the same email twice); a paused
  // one runs only when the person asked for it now (Run now, the desk's run). Why an automation cannot
  // run now, as a refusal: asked before a run starts (Run now says it), and again by the run itself.
  // beside: its rows are worked side by side, so another run of it is in no one's way.
  refuseRun(automation: Automation, options: { asked?: boolean } = {}, beside = false): RunPlace {
    const module = this.placeOf(automation)
    if (!module) throw new Refused('That automation’s module is not there.')
    if (!beside && this.world.tasks.openOfAutomation(automation.id))
      throw new Refused(
        `${automation.name} is still on its last run; it runs again when that one is finished.`,
      )
    if (
      !beside &&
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

  // A module's workflow runs its steps (workflow.ts); an agent's routine wakes its agent.
  async runAutomation(
    automation: Automation,
    who?: RunFor,
    given: object = {},
    options: RunOptions = {},
  ): Promise<RunOutcome> {
    // one that works each row on its own: the row it is given, or as many as there is room for (alone.ts)
    const alone = rowsOf.aloneIn(this, automation)
    const row = alone ? rowsOf.rowGiven(this.world, automation, given, options) : null
    const module = this.refuseRun(automation, options, !!alone)
    who = this.world.visits.ranFor(who)
    if (alone && !row && !options.only)
      return rowsOf.startRows(this, automation, module, alone, who)
    if (row) options = { ...options, alone: row }
    if (!automation.module) return wake(this, automation, module, who, given, options)
    // a module built before workflows stops until it is rebuilt (the workflows design, call 7)
    if (!isWorkflowFile(automation.file))
      throw new Refused(
        `${automation.name} is in the shape modules had before workflows; it runs again once ${module.name} is rebuilt.`,
      )
    const file = this.fileOf(automation.id, module)
    if (!file) throw new Refused(`${automation.name}'s file is not there.`)
    return runWorkflow(this, automation, module, file, who, { ...given }, options)
  }

  // Where an automation's script runs from: its module, or its agent's folder.
  placeOf(s: Automation): RunPlace | null {
    if (s.module) return this.world.shape.module(s.module) ?? null
    if (!s.agent) return null
    const name = s.agent === CHIEF ? CHIEF_CARD.name : this.world.agents.get(s.agent)?.name
    if (!name) return null
    const dir = this.world.agents.dirOf(s.agent)
    const check = scriptOfOne(s)
    return { id: null, name, dir, ...(check ? { box: dirname(join(dir, check.script)) } : {}) }
  }

  // A run with no script of its own, already over: its automation woke the agent straight away.
  openRun(
    s: Automation,
    words: string,
    step: { parent: string | null; name: string | null } = { parent: null, name: null },
  ): string {
    const id = newId('n')
    const at = now()
    exec(
      this.world.db,
      "INSERT INTO runs (id, automation_id, module_id, started_at, ended_at, state, words, parent, step) VALUES (?, ?, ?, ?, ?, 'ok', ?, ?, ?)",
      id,
      s.id,
      s.module,
      at,
      at,
      words,
      step.parent,
      step.name,
    )
    if (!step.parent)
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

  // A run stopped by the person, a workflow's at the step it is on: the one running here is told; a
  // row left running by a core that stopped is ended as stopped, so Stop does what it says.
  stop(runId: string): boolean {
    const open = all<RunRowDb>(
      this.world.db,
      "SELECT * FROM runs WHERE (id = ? OR parent = ?) AND state = 'running'",
      runId,
      runId,
    )
    const c = open.map((r) => this.running.get(r.id)).find(Boolean)
    if (c) {
      c.abort()
      return true
    }
    if (!open.length) return false
    for (const r of open) this.end(toRun(r), 'stopped', `${this.labelOf(toRun(r))} was stopped.`)
    return true
  }

  // The runs a core that stopped left running (a crash, a restore): nothing runs them now, so
  // each ends as failed with its words, at the next start, rather than showing as running for ever.
  // A workflow's run waiting on its agent's task is not cut short: nothing runs while it waits.
  private endOrphans(): void {
    const waiting = new Set(
      all<{ id: string }>(
        this.world.db,
        "SELECT id FROM runs WHERE state = 'running' AND json_extract(data, '$.workflow.waiting') IS NOT NULL",
      ).map((r) => r.id),
    )
    for (const row of all<RunRowDb>(this.world.db, "SELECT * FROM runs WHERE state = 'running'")
      .map(toRun)
      .filter((r) => !waiting.has(r.id)))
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

  // An automation's runs, or every one, newest first: a workflow's run, its steps' runs under it.
  runsOf(automation: string, limit: number): RunRow[] {
    return all<RunRowDb>(
      this.world.db,
      'SELECT * FROM runs WHERE automation_id = ? AND parent IS NULL ORDER BY started_at DESC LIMIT ?',
      automation,
      limit,
    ).map(toRun)
  }

  runs(limit = 50): RunRow[] {
    return all<RunRowDb>(
      this.world.db,
      'SELECT * FROM runs WHERE parent IS NULL ORDER BY started_at DESC LIMIT ?',
      limit,
    ).map(toRun)
  }

  // A workflow's run's steps, in the order they ran.
  stepsOf(run: string): RunRow[] {
    return all<RunRowDb>(
      this.world.db,
      'SELECT * FROM runs WHERE parent = ? ORDER BY started_at, rowid',
      run,
    ).map(toRun)
  }
}
