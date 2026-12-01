import { type BrowserEngine, type Effect, Problem } from '@alpha/connector-sdk'
import { guide, Summary, TONES } from '@alpha/kit-sdk'
import { z } from 'zod'
import type { ConnectorService } from '../../connectors/service.ts'
import type { Intake } from '../../files/intake.ts'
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

// What a page is, for the model that draws one.
export const PAGE = [
  'A page (pages/<name>.html): a <title>, <meta name="alpha-front"> when the module should open on it, <meta name="alpha-print" content="landscape"> when it is wide, <meta name="alpha-record" content="<table>"> when it belongs to each record of one of the module’s own tables (it is drawn on that record’s page, with alpha.record its row’s id: read that row with alpha.rows), then a <script> that calls alpha.page(async () => [ ...blocks ]).',
  'Inside it: await alpha.rows(table) gives the module’s rows as { id, values by field name, kinds, at: when the row was added (an ISO time) }; await alpha.history(table, field) gives each row’s values of that field, oldest first, as { row, changes: [{ value, at }] }; alpha.input(name, { options }) offers a chooser and returns its value; alpha.open({ table, rows: [ids] }) or alpha.open({ table, row }) opens rows in the window; a block’s open of { table, row, field } on a value drawn from that field opens its source on a click, and the person edits it in place by a double-click, in the window’s own editor; alpha.fmt(value, unit) writes a number, date or money as the window does.',
  'Blocks: { heading, note? }, a string or { text }, { stats: [{ label, value, unit?, of?, change?: { value, unit?, label?, better? }, tone?, open? }] }, { chart: { title?, kind: line | bar, rows, x, series: [{ field, label?, unit? }], target?: { value, label? } } }, { table: { title?, note?, columns: [{ field, label?, unit? }], rows } } where a cell may be { value, of?, tone?, open? }, { list: { title?, items: [{ text, tone?, open? }] } }, { card: { title?, text } }, { grid: { columns?, blocks } }, { button: { label, says, agent? } } (asks Alpha in the person’s words; agent names one of the module’s agents, asked instead), { pairs: { title?, items: [{ label, value, unit?, note?, tone?, change?, open? }] } } (label and value rows), { bars: { title?, items: [{ label, value, unit?, note?, change?, open? }] } } (a few items as bars), { callout: { title?, text, note? } } (a paragraph or a list of them, set apart), { section: { title, note?, aside?, blocks } } (one card holding a part of the page: draw a report as sections). A heading’s, a section’s or a table’s note sits in the ⓘ beside its title, so it is never a sentence on the page; a table or a list past five rows folds under All N (fold: false shows them all). A chart offers Chart or Table; a chart value with where it came from (alpha.source) opens it on a click. tone is good, warn or bad. A chart series may carry kind (bar or line) and axis: right, to set a line on its own axis over bars; a chart’s current names the x whose bars stand out. A stat’s change may be a list (on last month, on last year). { heading, level: 1, aside?, asideNote? } is the page’s own title; a heading takes open, and its aside asideOpen, when it shows a field of one row. <meta name="alpha-look" content="document"> draws a report or statement as a document: small section labels, soft tiles and bare tables.',
  'A tab on a table’s rows (module.yaml tabs:, kit API 6) is drawn by a page for each row it shows on: await alpha.row() gives that row (values by field key, each relation by name, and the rows of any table that link to it); a tab with a maker gives await alpha.tab(), what its maker made for the row and the month picked, each value { value, source, key } with asOf; hand that value itself to a block (a stat’s value, a text) so a click shows where it came from and a double-click edits it in the person’s own version of the tab, never the rows.',
  'On a row’s tab a page may also act, as the person, through the window: { button: { label, runs } } runs what the row’s own button of that name runs (an automation with a row trigger on that table); { form: { fields: [names], label? } } sets those fields of this row; { form: { adds: table, fields: [names], label? } } adds a row to one of the module’s tables that links to this row, linked to it (notes, payments, visits). A value drawn with open { table, row, field } opens that row on a click, edits it on a double-click, and a right-click gives Open and Delete (asked). Use these rather than a button that asks Alpha to do it.',
  "Only when no block above can show it (a timeline, a seating plan, a pipeline drawn as stages), keep a custom component, components/<name>.js, its first line a comment saying why no standard block fits: alphaKit.component('<name>', (data, kit) => node) draws one kind of block, used in a page as any other ({ <name>: data }). kit gives el(tag, attrs, children), svg(…), fmt, money, num, plain, opener(target) (a row’s value opens, edits and right-clicks as any other), sourceOf, tone(t) and place(node, { width, left, top, height, position, display, gap, … }), its one way to say where and how big; it uses the kit’s classes (ak-card, ak-note, ak-open, ak-tone-good…) and never a colour, font or style of its own. Components are one set for the whole Alpha: any module’s page may use any, so reuse one that fits before making another.",
  'A page reads its own module’s tables only and writes nothing itself; it reaches nothing outside its frame. Alpha’s look is the kit’s: no colours, fonts or line weights of your own. Look at it (look with module and page, and row for a tab’s page) before you say it is done.',
].join('\n')

// What a script may call: the kit API's own guide (kit-sdk), the same source as the host and
// the reference page.
export const SCRIPT = guide()

// The grammar of a saved view, fetched with guide (about: views) when a turn saves one.
export const VIEWS =
  'A saved view (a list), given to shape save_view as view (a change names only what changes; fields by name). A list picks which rows show: its filters, search, sorts and columns; how a table is drawn (view.kind and what that kind reads: by, until, group, measure) is each person’s own, chosen by them, and a list you lay out also draws the table that way for the person you are working for. view.kind: table, board, list, gallery, calendar, chart, form, map; filters { match: all or any, rules: [{ field, op, value, value2, values }] }: ops for text is, is_not, contains, not_contains, starts, ends; for numbers and money eq, ne, gt, lt, between (value, value2); for dates before, after, between, today, this_week, next_days (value: days); for a choice in (values; is any of them); for a choice holding several (tags) in (has any of), all_of, none_of (values); for any empty, not_empty. sorts [{ field, dir: asc or desc }] in order; group (a choice, text or date field); by (the date a calendar is laid on; a chart’s bars are by group, else by the months of by; a map’s latitude, with until its longitude, or its column of points such as "35.2, -80.8"; a map colours its points by group); measure (a number a chart adds up; none counts rows); hidden and order (fields); widths { field: px }; frozen (how many columns stay at the left as it scrolls across, 1 or more); wrap (fields whose words run onto more lines); overflow (fields whose long words run on over the empty cells after them; a field in neither is cut at the column’s edge); totals { field: sum, avg, min, max, count, empty, filled, unique, earliest, latest }; colours { tint: a choice whose colours tint rows, when: [field, op: gt, lt, eq, before or after, value, tone: good, warn, bad or accent ] }.'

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
  tab: (i) => (i.action === 'list' || i.action === 'read' ? 'read' : 'write'),
  connect: () => 'sign_in',
  look: () => 'read',
  browse: () => 'read',
  keep: () => 'write',
  run: () => 'write',
  guide: () => 'read',
  rule: () => 'write',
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
