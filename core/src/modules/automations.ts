// Automations: a module's standing work is a workflow, a file `workflows/<name>.md` in its module
// (kit API 7), its front matter saying when it starts, the steps it runs in order and what it may
// touch, and its brief; an agent's own routine is a file `automations/<name>.md` in its folder, one
// step on a clock. The world keeps each one's state (on or paused), its start and its steps as read;
// the file stays the truth.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  AutomationFront,
  type AutomationFrontMatter,
  type Runs,
  type StepFront,
  type Trigger,
  triggersOf,
  WEEK_DAYS,
  WorkflowFront,
} from '@alpha/kit-sdk'
import { Cron } from 'croner'
import { parse } from 'yaml'
import { z } from 'zod'
import { CHIEF, CHIEF_CARD } from '../world/agents/index.ts'
import { all, json, newId, now, run } from '../world/db.ts'
import { Refused } from '../world/kinds.ts'
import type { Module } from '../world/shape/index.ts'
import type { World } from '../world/world.ts'

// The trigger, the script and the front matter are the kit API's (kit-sdk).
export type { Runs, Trigger }

// A trigger as the person reads it, a table's rows in its own words ("a job", never "a row of
// Jobs").
export function whenWords(t: Trigger | Trigger[] | null): string {
  return triggersOf(t).map(oneWhen).join(', and ')
}

// Whether the clock starts it, every so often.
export const onSchedule = (t: Trigger | Trigger[] | null): boolean =>
  triggersOf(t).some((x) => 'every' in x || 'cron' in x)

// One row of a table, in the table's own name: "Jobs" a job, "Companies" a company.
export function oneRow(table: string): string {
  const t = table.toLowerCase()
  if (t.endsWith('ies')) return `${t.slice(0, -3)}y`
  if (/(ss|x|ch|sh)es$/.test(t)) return t.slice(0, -2)
  return t.endsWith('s') && !t.endsWith('ss') ? t.slice(0, -1) : t
}
const aRow = (table: string) => {
  const one = oneRow(table)
  return `${/^[aeiou]/.test(one) ? 'an' : 'a'} ${one}`
}

const dayName = (d: string) => d.charAt(0).toUpperCase() + d.slice(1)

function oneWhen(t: Trigger): string {
  if ('every' in t) {
    const named = (WEEK_DAYS as readonly string[]).includes(t.every)
    return `every ${named ? dayName(t.every) : t.every}${t.at ? ` at ${t.at}` : ''}`
  }
  if ('cron' in t) return cronWords(t.cron)
  if ('filed' in t) return 'when a document is filed'
  if ('row' in t) return `when someone presses ${t.button} on ${aRow(t.row)}`
  if ('becomes' in t) return `when ${aRow(t.in)} becomes ${t.becomes}`
  const tables = Array.isArray(t.changes) ? t.changes : [t.changes]
  return `when ${tables.join(' or ')} change${tables.length === 1 ? 's' : ''}`
}

// A pattern as the person reads it, the common ones in words and any other as it is.
function cronWords(cron: string): string {
  const [min = '', hour = '', dom = '', mon = '', dow = ''] = cron.trim().split(/\s+/)
  const each = /^\*\/(\d+)$/.exec(min)
  if (each && hour === '*' && dom === '*' && mon === '*' && dow === '*')
    return `every ${each[1]} minutes`
  const hours = /^\*(?:\/(\d+))?$/.exec(hour)
  if (/^\d+$/.test(min) && hours && dom === '*' && mon === '*' && dow === '*') {
    const n = Number(hours[1] ?? 1)
    const past = Number(min) ? `, ${Number(min)} minutes past` : ''
    return `every ${n === 1 ? 'hour' : `${n} hours`}${past}`
  }
  // several times a day: 09:00, 13:00 and 17:00
  if (
    /^\d+$/.test(min) &&
    /^\d+(?:,\d+)+$/.test(hour) &&
    dom === '*' &&
    mon === '*' &&
    dow === '*'
  ) {
    const at = hour.split(',').map((h) => `${h.padStart(2, '0')}:${min.padStart(2, '0')}`)
    return `every day at ${at.slice(0, -1).join(', ')} and ${at.at(-1)}`
  }
  if (/^\d+$/.test(min) && /^\d+$/.test(hour) && mon === '*') {
    const at = `at ${hour.padStart(2, '0')}:${min.padStart(2, '0')}`
    if (dom === '*' && dow === '*') return `every day ${at}`
    if (dom === '*' && dow === '1-5') return `every weekday ${at}`
    if (dom === '*' && /^[0-6]$/.test(dow))
      return `every ${dayName(WEEK_DAYS[Number(dow)] as string)} ${at}`
    if (/^\d+$/.test(dom) && dow === '*') return `on day ${dom} of each month ${at}`
  }
  return `on the pattern ${cron}`
}

const HOUR = 3_600_000
const DAY = 86_400_000
type Every = Extract<Trigger, { every: string }>

function onItsDay(every: Every['every'], d: Date): boolean {
  if (every === 'weekday') return d.getDay() !== 0 && d.getDay() !== 6
  const day = (WEEK_DAYS as readonly string[]).indexOf(every)
  return day < 0 || d.getDay() === day
}

// The least time between two runs of a daily, weekly or monthly trigger, so Run now does not bring
// on the next one by itself. A month is four weeks, the shortest a month is.
export const gapOf = (every: Every['every']) =>
  every === 'month' ? 27 * DAY + HOUR : every === 'week' ? 6 * DAY + HOUR : HOUR

// The latest moment at or before now that a daily or weekly trigger names.
export function latestAt(t: Every, nowMs: number): Date {
  const [h, m] = (t.at ?? '00:00').split(':').map(Number)
  const at = new Date(nowMs)
  at.setHours(h ?? 0, m ?? 0, 0, 0)
  if (at.getTime() > nowMs) at.setDate(at.getDate() - 1)
  while (!onItsDay(t.every, at)) at.setDate(at.getDate() - 1)
  return at
}

// When an automation on the clock came due, so a run that starts late can be told so.
export function cameDue(
  t: Trigger | Trigger[] | null,
  lastRunAt: string | null,
  nowMs: number,
): Date | null {
  const last = lastRunAt ? Date.parse(lastRunAt) : 0
  for (const x of triggersOf(t)) {
    if ('every' in x)
      return x.every === 'hour'
        ? new Date(last ? Math.min(nowMs, last + HOUR) : nowMs)
        : latestAt(x, nowMs)
    if ('cron' in x && last) return new Cron(x.cron).nextRun(new Date(last)) ?? null
  }
  return null
}

// When a trigger on the clock next fires, after its last run; a trigger on changes has no time.
// The same rule as the runner's (runs.ts `due`): a day's run is due once its hour has passed.
// Of a list, the earliest.
export function nextRun(
  t: Trigger | Trigger[] | null,
  lastRunAt: string | null,
  nowMs: number,
): Date | null {
  const times = triggersOf(t)
    .map((x) => nextRunOf(x, lastRunAt, nowMs))
    .filter((d): d is Date => d !== null)
  return times.length ? new Date(Math.min(...times.map((d) => d.getTime()))) : null
}

function nextRunOf(t: Trigger, lastRunAt: string | null, nowMs: number): Date | null {
  const last = lastRunAt ? Date.parse(lastRunAt) : 0
  if ('every' in t) {
    if (t.every === 'hour') return new Date(Math.max(nowMs, last + HOUR))
    const gap = gapOf(t.every)
    if (last < latestAt(t, nowMs).getTime() && nowMs - last >= gap) return new Date(nowMs) // due now
    const [h, m] = (t.at ?? '00:00').split(':').map(Number)
    const earliest = Math.max(nowMs, last + gap)
    const at = new Date(earliest)
    at.setHours(h ?? 0, m ?? 0, 0, 0)
    if (at.getTime() < earliest) at.setDate(at.getDate() + 1)
    while (!onItsDay(t.every, at)) at.setDate(at.getDate() + 1)
    return at
  }
  if ('cron' in t) return new Cron(t.cron).nextRun(new Date(Math.max(nowMs, last))) ?? null
  return null
}

// A step as the world keeps it: its name and what does it.
export interface StepRow {
  name: string
  runs: Runs | null
  wakes: boolean
  makes: string | null // the tab it makes, by key
  reads?: string | null // the setup table whose rows it works through
  asks?: 'review' | 'question' // it asks the person about each row: its own tab of the module
}

export interface Automation {
  id: string
  module: string | null // none: it sits in an agent's own folder
  agent: string | null // who its waking step wakes; none: no step wakes one
  by: string | null // who asked for an agent's own
  name: string
  description: string | null
  file: string
  state: 'on' | 'paused'
  trigger: Trigger | Trigger[]
  steps: StepRow[] // one or more, in the order they run; an agent's routine is one
  cursor: string | null
  lastRunAt: string | null
}

// The scripts an automation's steps run, in order.
export const stepScripts = (a: { steps: StepRow[] }): string[] =>
  a.steps.flatMap((s) => (s.runs ? [s.runs.script] : []))

// An agent's routine's check, or a one-step workflow's script: the script of its one step.
export const scriptOfOne = (a: { steps: StepRow[] }): Runs | null =>
  a.steps.length === 1 ? (a.steps[0]?.runs ?? null) : null

// A step as its file says it.
export interface StepFile {
  name: string
  does: string[]
  runs: Runs | null
  makes: AutomationFrontMatter['makes'] | null // a tab it makes row by row (tabs on every row)
  wakes: boolean | string // true, or the key of one of its kit's agents
  readsForm: boolean // its agent fills a form in to read it, and never sends it (rules W19)
  asks: StepFront['asks'] | null // the person, about each row (rules W17)
  reads: string | null // a setup table whose rows it works through, one by one
  on: string | null // the table whose rows it works on
  lines: { table: string; headings: string[] } | null
  outcomes: { name: string; does: string; sets: Record<string, string> | null }[]
  onlyFor: string | null
}

export interface AutomationFile {
  name: string
  description: string | null
  trigger: Trigger | Trigger[] | null
  steps: StepFile[] // one or more, in order
  touches: string[] | null // null: it names none, so its module's own tables
  effects: string[] | null // null: the file says nothing, an older one
  needs: { connectors: string[]; some_rows: string[]; tables: string[] }
  input: AutomationFrontMatter['input'] | null
  budget: { minutes: number; runs: number }
  brief: string
  workflow: boolean // a module's workflow (workflows/), not an agent's routine
  copies?: string | null // the connector whose data it only keeps in step (Kept in sync)
}

// A file's place says what it is: a module's workflow, or an agent's routine.
export const isWorkflowFile = (file: string) => /(^|\/)workflows\/[^/]+\.md$/.test(file)

export function readAutomation(file: string): AutomationFile {
  return parseAutomation(readFileSync(file, 'utf8'), file)
}

const stepOf = (s: StepFront): StepFile => ({
  name: s.name,
  does: Array.isArray(s.does) ? s.does : [s.does],
  runs: s.runs ?? null,
  makes: s.makes ?? null,
  wakes: s.wakes,
  readsForm: !!s.reads_form,
  asks: s.asks ?? null,
  reads: s.reads ?? null,
  on: s.on ?? null,
  lines: s.lines ?? null,
  outcomes: (s.outcomes ?? []).map((o) => ({ name: o.name, does: o.does, sets: o.sets ?? null })),
  onlyFor: s.only_for ?? null,
})

export function parseAutomation(text: string, file: string): AutomationFile {
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text)
  if (!m) throw new Refused(`${file} has no front matter.`)
  const raw = parse(m[1] as string)
  const fileName = (file.split('/').pop() as string).replace(/\.md$/, '')
  const brief = (m[2] as string).trim()
  if (isWorkflowFile(file)) {
    const front = WorkflowFront.safeParse(raw)
    if (!front.success)
      throw new Refused(`The workflow ${file} is not right: ${z.prettifyError(front.error)}`)
    const w = front.data
    return {
      name: w.name ?? fileName,
      description: w.description ?? null,
      trigger: w.trigger,
      steps: w.steps.map(stepOf),
      touches: w.touches ?? null,
      effects: w.effects ?? null,
      needs: w.needs,
      input: w.input ?? null,
      budget: w.budget,
      brief,
      workflow: true,
      copies: w.copies ?? null,
    }
  }
  const front = AutomationFront.safeParse(raw)
  if (!front.success)
    throw new Refused(`The automation ${file} is not right: ${z.prettifyError(front.error)}`)
  const name = front.data.name ?? fileName
  return {
    name,
    description: front.data.description ?? null,
    trigger: front.data.trigger,
    // a routine is one step, named as it is
    steps: [
      {
        name,
        does: [],
        runs: front.data.runs ?? null,
        makes: front.data.makes ?? null,
        wakes: front.data.wakes,
        readsForm: false,
        asks: null,
        reads: null,
        on: null,
        lines: null,
        outcomes: [],
        onlyFor: null,
      },
    ],
    touches: front.data.touches ?? null,
    effects: front.data.effects ?? null,
    needs: front.data.needs,
    input: front.data.input ?? null,
    budget: front.data.budget,
    brief,
    workflow: false,
  }
}

// The steps of a file as the world keeps them.
export const stepRows = (a: AutomationFile): StepRow[] =>
  a.steps.map((s) => ({
    name: s.name,
    runs: s.runs,
    wakes: !!s.wakes,
    makes: s.makes?.tab ?? null,
    reads: s.reads,
    ...(s.asks ? { asks: s.asks.fills ? ('question' as const) : ('review' as const) } : {}),
  }))

// The module's automations as its files say: new ones start in `state`, known ones keep theirs, and
// one whose file is gone goes. An automation is known by its file first, then its name, so a rename
// in the file keeps it whole: its state, last run and history. Returns how many there are.
export function syncAutomations(world: World, module: Module, state: 'on' | 'paused'): number {
  return syncFiles(world, { module, agent: null, by: null }, module.dir, state)
}

// An agent's own automations, from its folder. A new one waits for its first time to come round.
// An agent's automation files: one new starts on, unless it came with a client's kit (paused)
export function syncAgentAutomations(
  world: World,
  agent: string,
  by: string | null,
  state: 'on' | 'paused' = 'on',
): number {
  return syncFiles(world, { module: null, agent, by }, world.agents.dirOf(agent), state)
}

type Home =
  | { module: Module; agent: null; by: null }
  | { module: null; agent: string; by: string | null }

function syncFiles(world: World, home: Home, root: string, state: 'on' | 'paused'): number {
  // a module's standing work is its workflows; an agent's, its routines
  const place = home.module ? 'workflows' : 'automations'
  const dir = join(root, place)
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.md')) : []
  const kept = new Set<string>() // the ids of the automations still there
  const of = home.module ? 'module_id = ?' : 'module_id IS NULL AND agent = ?'
  const key = home.module ? home.module.id : home.agent
  const module = home.module?.id ?? null
  for (const f of files) {
    const a = readAutomation(join(dir, f))
    const waking = a.steps.find((x) => x.wakes)?.wakes ?? false
    type Known = { id: string; name: string; agent: string | null }
    const byFile = all<Known>(
      world.db,
      `SELECT id, name, agent FROM automations WHERE ${of} AND file = ?`,
      key,
      `${place}/${f}`,
    )[0]
    const known =
      (byFile && !kept.has(byFile.id) ? byFile : undefined) ??
      all<Known>(
        world.db,
        `SELECT id, name, agent FROM automations WHERE ${of} AND name = ?`,
        key,
        a.name,
      ).find((x) => !kept.has(x.id))
    // which agent a module's automation wakes: the person's choice on Setup once made, else the one
    // its kit names by key (that agent comes after the kit's automations: until then none, and the
    // install syncs again), else the Chief of staff. An agent's own automation wakes that agent.
    const wakes = (was: string | null): string | null => {
      if (!home.module) return home.agent
      if (!waking) return null
      if (was) return was
      if (typeof waking === 'string')
        return world.agents.shipped(home.module.id, waking)?.id ?? null
      return CHIEF
    }
    if (known) {
      kept.add(known.id)
      run(
        world.db,
        'UPDATE automations SET name = ?, file = ?, trigger = ?, runs = ?, steps = ?, description = ?, agent = ? WHERE id = ?',
        a.name,
        `${place}/${f}`,
        json(a.trigger),
        a.steps[0]?.runs ? json(a.steps[0].runs) : null,
        json(stepRows(a)),
        a.description,
        wakes(known.agent),
        known.id,
      )
      if (known.name !== a.name)
        world.line({
          actor: { kind: 'system' },
          kind: 'shaped',
          words: `${known.name} is now called ${a.name}.`,
          data: { automation: known.id, from: known.name, to: a.name },
          module,
        })
    } else {
      const id = newId('sch')
      kept.add(id)
      run(
        world.db,
        'INSERT INTO automations (id, module_id, agent, made_by, name, file, state, trigger, runs, steps, description, last_run_at, cursor) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        id,
        module,
        wakes(null),
        home.by,
        a.name,
        `${place}/${f}`,
        state,
        json(a.trigger),
        a.steps[0]?.runs ? json(a.steps[0].runs) : null,
        json(stepRows(a)),
        a.description,
        home.module ? null : now(),
        // a start on a state counts rows that become it from now on, never the ones already there
        triggersOf(a.trigger).some((t) => 'becomes' in t) ? String(world.lastLineId()) : null,
      )
    }
  }
  // one kept from before workflows waits for its module to be rebuilt (W13), never dropped by
  // another file's keep: a workflow of its name takes its place, or its file is taken out
  for (const a of all<{ id: string; name: string; file: string }>(
    world.db,
    `SELECT id, name, file FROM automations WHERE ${of}`,
    key,
  ))
    if (
      !kept.has(a.id) &&
      !(home.module && !isWorkflowFile(a.file) && existsSync(join(root, a.file)))
    ) {
      // its runs stay in the history, no longer tied to it
      run(world.db, 'UPDATE runs SET automation_id = NULL WHERE automation_id = ?', a.id)
      run(world.db, 'DELETE FROM automations WHERE id = ?', a.id)
      // its rules go with it; the journal keeps them
      world.rules.removeScoped({ automation: a }, { actor: { kind: 'system' } })
    }
  return kept.size
}

interface AutomationRow {
  id: string
  module_id: string | null
  agent: string | null
  made_by: string | null
  name: string
  description: string | null
  file: string
  state: 'on' | 'paused'
  trigger: string
  runs: string | null
  steps: string | null // none: kept before workflows, read from runs as one step
  cursor: string | null
  last_run_at: string | null
}

export function automations(world: World, moduleId?: string): Automation[] {
  return all<AutomationRow>(
    world.db,
    `SELECT * FROM automations ${moduleId ? 'WHERE module_id = ?' : ''} ORDER BY name`,
    ...(moduleId ? [moduleId] : []),
  ).map((r) => ({
    id: r.id,
    module: r.module_id,
    agent: r.agent,
    by: r.made_by,
    name: r.name,
    file: r.file,
    state: r.state,
    description: r.description,
    trigger: JSON.parse(r.trigger) as Trigger | Trigger[],
    steps: r.steps
      ? (JSON.parse(r.steps) as StepRow[])
      : [
          {
            name: r.name,
            runs: r.runs ? (JSON.parse(r.runs) as Runs) : null,
            wakes: !!r.agent,
            makes: null,
          },
        ],
    cursor: r.cursor,
    lastRunAt: r.last_run_at,
  }))
}

// The automations a person sees and the scheduler starts: none that came with a plugin switched off
// here, nor any waking an agent it brought (rules P1).
export function shownAutomations(world: World, moduleId?: string): Automation[] {
  const off = world.offModules()
  const all = automations(world, moduleId)
  if (!off.size) return all
  const hidden = new Set(
    world.agents
      .list(true)
      .filter((a) => a.source && off.has(a.source))
      .map((a) => a.id),
  )
  return all.filter((a) => !(a.module && off.has(a.module)) && !(a.agent && hidden.has(a.agent)))
}

export const agentName = (world: World, agent: string): string =>
  agent === CHIEF ? CHIEF_CARD.name : (world.agents.get(agent)?.name ?? 'An agent')

// One agent's own automations.
export const agentAutomations = (world: World, agent: string): Automation[] =>
  automations(world).filter((a) => a.module === null && a.agent === agent)

// Which agent a module's automation wakes: the person's choice, on the module's Setup.
export function setAutomationAgent(world: World, id: string, agent: string, user: string): void {
  const a = automations(world).find((x) => x.id === id)
  if (!a?.module || !a.agent) throw new Refused('That automation does not wake an agent.')
  if (agent !== CHIEF && !world.agents.get(agent)) throw new Refused('That agent is not there.')
  if (a.agent === agent) return
  run(world.db, 'UPDATE automations SET agent = ? WHERE id = ?', agent, id)
  world.line({
    actor: { kind: 'person', id: user },
    kind: 'automation',
    words: `${a.name} now wakes ${agentName(world, agent)}.`,
    data: { automation: id, agent },
    user,
    module: a.module,
  })
}

export function setAutomationState(
  world: World,
  id: string,
  state: 'on' | 'paused',
  user: string,
): void {
  const a = automations(world).find((x) => x.id === id)
  if (!a) throw new Refused('That automation is not there.')
  if (a.state === state) return
  run(world.db, 'UPDATE automations SET state = ? WHERE id = ?', state, id)
  world.line({
    actor: { kind: 'person', id: user },
    kind: 'automation',
    words: state === 'on' ? `Turned on ${a.name}.` : `Paused ${a.name}.`,
    data: { automation: id, state },
    user,
    module: a.module,
  })
}

// The buttons its module's workflows put on each of a table's rows (a row trigger naming the
// table, by its name or its slug); a paused one's too, since paused never stops a person's own
// press (rules W11).
export function rowButtons(
  world: World,
  t: { id: string; name: string; slug: string; module: { id: string } },
): { automation: string; label: string }[] {
  return automations(world, t.module.id).flatMap((a) =>
    triggersOf(a.trigger).flatMap((x) =>
      'row' in x &&
      !x.words &&
      [t.name, t.slug].some((n) => n.toLowerCase() === x.row.toLowerCase())
        ? [{ automation: a.id, label: x.button }]
        : [],
    ),
  )
}
