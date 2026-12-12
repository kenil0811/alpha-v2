import { type BrowserEngine, type Effect, Problem } from '@alpha/connector-sdk'
import { Summary, TONES } from '@alpha/kit-sdk'
import { z } from 'zod'
import type { ConnectorService } from '../../connectors/service.ts'
import type { Intake } from '../../files/intake.ts'
import type { Maker } from '../../made/maker.ts'
import type { Drafts } from '../../modules/drafts.ts'
import type { AutomationRunner } from '../../modules/runs/index.ts'
import type { AgentAsk } from '../../world/agents/asks.ts'
import type { Actor } from '../../world/journal.ts'
import { FIELD_KINDS, PROVENANCE_KINDS, Refused, type Said } from '../../world/kinds.ts'
import type { Table } from '../../world/shape/index.ts'
import type { User, World } from '../../world/world.ts'
import { entry, type ToolEntry, type ToolResult } from '../registry.ts'

// Where the desk is: whose turn, on which of their messages. Set by the desk before each turn.
export interface TurnContext {
  user: User
  turn: string | null
  said: Said | null
  message: string | null
  from?: { id: string; name: string } | null // the module the person asked from (Ask, ⌘J)
  agent?: string | null // whose conversation this is; none is the Chief of staff's
  ask?: string | null // the ask this turn answers, when another agent asked
  root?: string | null // the person's request this chain of asks serves; this turn's when none
  named?: string[] // the teammates the person picked with @ on this message
  // the person's answer on a question card in their own conversation that this turn carries on
  // from: their word as much as a message is, for a file they ask for (Export)
  answered?: { card: string; words: string } | null
}

export interface Here {
  current: TurnContext
  fromSubagent: boolean
  // the tables whose fields and meanings the model has been given this session: a table is
  // described on its first touch, again after compaction
  touched: Set<string>
  // the modules this turn worked in, by the tables its tools read or wrote: where a call that
  // touches no table is, for the boundaries (rules K4)
  worked?: Set<string>
  // what a turn keeps only if it finishes: a turn that fails saves nothing
  afterTurn: (() => void)[]
  bus?: AgentBus | undefined // reaches the other agents' desks
  // a module's automation's work, which a whole team may read: it reads and saves the firm's
  // memories only, never one person's own (memory step 1, call 14)
  firmOnly?: boolean
  picture?: string // the last browse step's picture, by its hash, for its step's line
}

export interface AgentBus {
  deliver(user: User, ask: AgentAsk): void // the receiver starts when it can
  stop(user: User, ask: AgentAsk): void // the asker called it off
  giveTask?(user: User, id: string, from: { root: string | null; hop: number }): void
  quietTask?(task: string): void
}

// What reaches past the world's tables: the browser engine and the runner of module scripts.
export interface Hands {
  browser: () => BrowserEngine
  runner: AutomationRunner
  browsers?: string // where the core's own browser is kept, to look at a module's page
  intake?: Intake // files that come by mail, proposed for filing
  drafts?: Drafts // automations' drafts, sent from the person's mail on their yes
  // the tools a plugin gives an agent its kit carries, in that agent's desks alone (rules P2)
  plugins?: (agent: string, here: Here) => ToolEntry[]
  maker?: Maker // files made from a conversation (Export), set by the engine
}

export const SERVER = 'alpha'

export const Provenance = z.object({
  kind: z.enum(PROVENANCE_KINDS),
  source: z
    .object({
      url: z.string(),
      document: z.string(),
      page: z.number(),
      file: z.string(),
      sheet: z.string(),
      cell: z.string(),
      line: z.number(),
      record: z.string(),
      inputs: z.array(z.string()),
      formula: z.string(),
      note: z.string(), // for a computed value: the sum with its numbers
      card: z.string(), // for a stated value: the card the person answered
    })
    .partial()
    .optional(),
  basis: z.string().optional(),
})

export const Field = z.object({
  name: z.string(),
  kind: z.enum(FIELD_KINDS),
  // one sentence on what the field means: a wall, so no field is made without one
  about: z.string().min(1),
  choices: z.array(z.string()).optional(),
  tones: z.record(z.string(), z.enum(TONES)).optional(),
  relates_to: z.string().optional(),
  many: z.boolean().optional(), // a relation holding a list of rows, a choice holding several
  part_of: z.boolean().optional(), // a relation to one row whose rows are part of it
  summary: Summary.optional(), // a summary's rows, what it does and its condition
  per: z.enum(['person', 'company']).optional(), // a person field: its table holds one row per person
})

export type Result = ToolResult

// One of Alpha's own tools, an entry under its server.
export const tool = <S extends z.ZodRawShape>(
  name: string,
  description: string,
  input: S,
  handler: (input: z.infer<z.ZodObject<S>>) => Promise<Result>,
  extras: { alwaysLoad?: boolean } = {},
): ToolEntry => entry(SERVER, name, description, input, handler, extras)

export function ok(value: unknown): Result {
  return {
    content: [
      { type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 1) },
    ],
  }
}

export function guard(fn: () => Result): Result {
  try {
    return fn()
  } catch (err) {
    const msg =
      err instanceof Refused
        ? err.message
        : `Something went wrong: ${err instanceof Error ? err.message : String(err)}`
    return { content: [{ type: 'text', text: msg }], isError: true }
  }
}

export async function guardAsync(fn: () => Promise<Result>): Promise<Result> {
  try {
    return await fn()
  } catch (err) {
    const msg =
      err instanceof Refused || err instanceof Problem
        ? err.message
        : `Something went wrong: ${err instanceof Error ? err.message : String(err)}`
    return { content: [{ type: 'text', text: msg }], isError: true }
  }
}

// The kit format's guide topics (scripts, pages, views, workflows, tabs and the rest) are made
// from kit-sdk's own words by pnpm kit-api and served from core/config/guide/ (config.ts guideTopic).

// The grammar of a task, fetched with guide (about: tasks) when a turn adds or changes one.
export const TASKS = [
  'task add: a task with its title, on the place it concerns: on { module, table, row, field, page } (find the row first with query or search). Without on it sits on the module the person asked from, or nowhere yet. Then say in a line where you put it, so they can change it. touches: other rows ({ kind: row, ref: <row id> }), people ({ kind: person, ref: <id in view people> }) or files ({ kind: file, ref: <hash> }) it is about. An open task on the same place with most of the same words comes back as similar: offer to keep one.',
  "due: a day (2026-10-24) or a moment (2026-10-24T10:00:00, the person's time unless it says its zone); remind_at: when to remind them (a Mac notification and a line on Home); repeat: every day, every weekday, every Monday, every 2 weeks, monthly, on the 1st of each month (each occurrence its own task, the next made when one is done); priority: high, normal or low; owner: me (the person), alpha, or the name of an automation that takes tasks (its file says tasks: true); parent: the task it sits under.",
  'change (and on, to move it), start, wait, done, drop, reopen: one task by its id.',
  "starts: when an agent given it begins, a moment in the person's time; none is at once. A repeating task given to an agent starts each copy on its due day by itself.",
].join('\n')

// The effect of a call, by tool and input: the gates read it.
export const EFFECTS: Record<string, (input: Record<string, unknown>) => Effect> = {
  query: () => 'read',
  search: () => 'read',
  shape: (i) => (i.action === 'remove_table' || i.action === 'remove_field' ? 'remove' : 'write'),
  write: () => 'write',
  change: (i) => (Array.isArray(i.remove) && i.remove.length ? 'remove' : 'write'),
  file: (i) => (i.action === 'read' ? 'read' : 'write'),
  ask: () => 'write',
  automation: (i) => (i.action === 'list' ? 'read' : 'write'),
  nothing_to_report: () => 'read',
  memory: (i) => (i.action === 'search' ? 'read' : 'write'),
  list_agents: () => 'read',
  ask_agent: () => 'write',
  answer: () => 'write',
  stop_agent: () => 'write',
  task: (i) => (i.action === 'remove' ? 'remove' : i.action === 'find' ? 'read' : 'write'),
  // a line of a row's discussion, its own and kept beside the row (A8)
  say: () => 'write',
  tab: (i) => (i.action === 'list' || i.action === 'read' ? 'read' : 'write'),
  connect: () => 'sign_in',
  sync: (i) => (i.action === 'list' ? 'read' : 'write'),
  look: () => 'read',
  browse: () => 'read',
  keep: () => 'write',
  run: () => 'write',
  module: (i) => (i.action === 'set' || i.action === 'test' ? 'write' : 'read'),
  build: () => 'write',
  guide: () => 'read',
  rule: () => 'write',
  // kept in Alpha for its person alone; the boundaries name it export (boundary.ts doesOf)
  export: () => 'write',
}

// A stated value that cites a card rests on the person's answer to it: a wall, so a card that is
// waiting, or one the person said no to, is never cited as their word.
export function cardsCited(
  world: World,
  rows: {
    provenance: z.infer<typeof Provenance>
    per_field?: Record<string, z.infer<typeof Provenance>> | undefined
  }[],
): void {
  for (const r of rows)
    for (const p of [r.provenance, ...Object.values(r.per_field ?? {})]) {
      const id = p.kind === 'stated' ? p.source?.card : undefined
      if (!id) continue
      const card = world.cards.get(id)
      if (!card || (card.state !== 'yes' && card.state !== 'answered'))
        throw new Refused(`Card ${id} has no answer from the person to rest a value on.`)
    }
}

export function tableOf(world: World, name: string): Table {
  const t = world.shape.table(name)
  if (!t) {
    const names = world.shape.tables().map((x) => x.name)
    throw new Refused(
      `There is no table called ${name}${names.length ? `; there are ${names.join(', ')}` : ''}.`,
    )
  }
  return t
}

// What a group of tools closes over: the world, where the desk is, the hands, the connectors,
// and the write context of the turn.
export interface Tooling {
  world: World
  here: Here
  hands?: Hands | undefined
  connectors?: ConnectorService | undefined
  ctx: () => { actor: Actor; user: string; turn: string | null; said: Said | null }
}

export { instructionsFile } from '../../world/how-to-work.ts'
