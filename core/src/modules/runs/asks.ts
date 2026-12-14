// A step that asks the person (docs/rules.md, W17): each row it comes to is put to them on a card of
// its own, with the fields they look at to decide, and waits there as long as they like, on no run:
// the run that put it there ends, and the workflow goes on with its other rows. Approve takes that
// row on through the steps after it; their own words take it back to the step that makes what they
// looked at, handed the words, and to this step once more; turned down, it goes no further. Only a
// person answers a card, so no step after one of these ever runs on a row nobody approved.
import { triggersOf } from '@alpha/kit-sdk'
import { config } from '../../config.ts'
import type { Card } from '../../world/cards.ts'
import { all, run as exec, now, one, parse } from '../../world/db.ts'
import type { Table } from '../../world/shape/index.ts'
import type { World } from '../../world/world.ts'
import { type Automation, automations, type StepFile } from '../automations.ts'
import { aloneIn, onRow } from './alone.ts'
import { fieldOf, holds } from './becomes.ts'
import { didNotFinish } from './due.ts'
import { type RowOut, rowOut, tableNamed } from './rows.ts'
import type { AutomationRunner } from './runner.ts'
import type { Handed } from './workflow.ts'

export const STEP_ASKS = 'workflow_asks'
export const SENT = 'Sent on ' // how the picture of a page sent on a yes is named, on its row

export interface Asked {
  automation: string // its id
  step: string
  table: string
  row: string
  yes: string
  no: string | null
  change: string | null // the step their own words take the row back to
  fills?: string // a question: the field their answer goes in, by id
  ticks?: string // and the field its tick is kept in, by id
  // the state the row was in as it was asked about, in the field its workflow starts on: once it has
  // left it (Skip, or what the person set), there is nothing to ask
  while?: { field: string; is: string }
  // the sites the row names where a step after works as the person: their yes is to that too (W18)
  sites?: string[]
}

// The steps after one that asked, for a row the person answered about.
export interface GoOn {
  step: number // the first of them
  row: string
  card: string
  change?: string // what they said to change, handed to the steps as alpha.input.change
}

export const askedOf = (card: Card): Asked | null =>
  card.call?.tool === STEP_ASKS ? (card.call.input as unknown as Asked) : null

// The rows put to the person, a card each; what the step's run says of it. In a try nobody is asked:
// the rows go on as if approved, so the steps after are tried too.
export function askAbout(
  runner: AutomationRunner,
  a: Automation,
  step: StepFile,
  rows: RowOut[],
  parent: string | null,
  acts = false, // a step after it wakes an agent, which may work on the row's sites
): { run: string; words: string } {
  const world = runner.world
  const asks = step.asks as NonNullable<StepFile['asks']>
  const table = tableNamed(world, a, step.on ?? '')
  const question = asks.fills ? table?.fields.find((f) => named(f.name, asks.fills)) : undefined
  const ticks = asks.ticks ? table?.fields.find((f) => named(f.name, asks.ticks)) : undefined
  const names = rows.map((r) => r.name)
  const words = !rows.length
    ? 'Nothing to put to you.'
    : runner.wakesNobody
      ? `Would ask about ${listed(names)}, a card each; the try goes on as if each was answered ${asks.yes}.`
      : `${rows.length === 1 ? '1 row waits' : `${rows.length} rows wait`} for you: ${listed(names)}.`
  const run = runner.openRun(a, words, { parent, name: step.name })
  if (!table || runner.wakesNobody) {
    if (table)
      for (const r of rows)
        leave(world, table, r.id, step, asks.yes, {
          actor: { kind: 'automation', id: a.name },
          run,
        })
    return { run, words }
  }
  for (const r of rows) {
    const sites = acts ? sitesOf(world, table, r.id) : []
    const call: Asked = {
      automation: a.id,
      step: step.name,
      table: table.id,
      row: r.id,
      yes: asks.yes,
      no: asks.no ?? null,
      change: asks.change ?? null,
      ...(question ? { fills: question.id } : {}),
      ...(ticks ? { ticks: ticks.id } : {}),
      ...(stands(world, a, table, r.id) ?? {}),
      ...(sites.length ? { sites } : {}),
    }
    // the same row asked about again (made again, or run again): the newer card takes its place
    for (const was of waitingOn(world, a.id, step.name, r.id))
      world.cards.withdraw(
        was.id,
        { kind: 'automation', id: a.name },
        `A newer one about ${r.name} takes its place.`,
      )
    world.cards.open({
      kind: 'question',
      words: r.name,
      detail: [
        shown(world, table, r.id, asks.shows),
        sites.length
          ? `**${asks.yes}** also lets Alpha fill this in and send it on ${sites.join(', ')} as you, as it is here. Anything else there asks you first.`
          : '',
      ]
        .filter(Boolean)
        .join('\n\n'),
      help: [
        ...step.does,
        asks.change
          ? `Say in your own words what to change, and ${asks.change} does it again and comes back to you.`
          : '',
      ]
        .filter(Boolean)
        .join(' '),
      options: [
        ...(question ? optionsOf(world, table, r.id, asks.options) : [asks.yes]),
        ...(asks.no ? [asks.no] : []),
      ],
      call: { tool: STEP_ASKS, input: { ...call } },
      actor: { kind: 'automation', id: a.name },
      user: runner.owner,
      run,
      module: a.module,
    })
  }
  runner.notify()
  return { run, words }
}

const named = (a: string, b: string | null | undefined) => a.toLowerCase() === b?.toLowerCase()

// What the person said on the row itself, where a question's answer goes.
const answerOn = (world: World, row: string, slug: string): string => {
  const v = world.records.get(row)?.record.values[slug]
  return typeof v === 'string' ? v.trim() : ''
}

// The answers they can press: the lines of the field that holds them.
function optionsOf(world: World, table: Table, row: string, field: string | undefined): string[] {
  const f = field ? table.fields.find((x) => named(x.name, field)) : undefined
  const lines = f ? answerOn(world, row, f.slug).split('\n') : []
  return [...new Set(lines.map((l) => l.trim()).filter(Boolean))]
}

// The state a row is in as it is asked about, when its workflow starts on a state of its table.
function stands(
  world: World,
  a: Automation,
  table: Table,
  row: string,
): Pick<Asked, 'while'> | undefined {
  for (const t of triggersOf(a.trigger)) {
    if (!('becomes' in t) || tableNamed(world, a, t.in)?.id !== table.id) continue
    const f = fieldOf(table, t)
    const is = f && world.records.get(row)?.record.values[f.slug]
    if (f && typeof is === 'string') return { while: { field: f.id, is } }
  }
  return undefined
}

// A card asked before its state was kept with it (14 Dec): the state its workflow starts on.
function startOf(world: World, asked: Asked, table: Table | undefined): Asked['while'] {
  const a = automations(world).find((x) => x.id === asked.automation)
  for (const t of a && table ? triggersOf(a.trigger) : []) {
    if (!('becomes' in t) || !table || tableNamed(world, a as Automation, t.in)?.id !== table.id)
      continue
    const f = fieldOf(table, t)
    if (f) return { field: f.id, is: t.becomes }
  }
  return undefined
}

// A row that left the state it was asked about in: its card goes, as there is nothing to ask.
function leftBehind(world: World): void {
  for (const { id } of all<{ id: string }>(
    world.db,
    `SELECT id FROM cards WHERE state = 'waiting' AND json_extract(call, '$.tool') = ?`,
    STEP_ASKS,
  )) {
    const card = world.cards.get(id)
    const asked = card ? askedOf(card) : null
    if (!card || !asked) continue
    const got = world.records.get(asked.row)
    const at = asked.while ?? startOf(world, asked, got?.table)
    if (!at) continue
    const f = got?.table.fields.find((x) => x.id === at.field)
    if (got && f && holds(got.record.values[f.slug], at.is)) continue
    world.cards.withdraw(id, { kind: 'system' }, `${card.words} has moved on.`)
  }
}

// The cards of a step that wait for the person, or those about one row.
export function waitingOn(world: World, automation: string, step: string, row?: string): Card[] {
  return all<{ id: string }>(
    world.db,
    `SELECT id FROM cards WHERE state = 'waiting' AND json_extract(call, '$.tool') = ?
     AND json_extract(call, '$.input.automation') = ? AND json_extract(call, '$.input.step') = ?`,
    STEP_ASKS,
    automation,
    step,
  )
    .flatMap((c) => world.cards.get(c.id) ?? [])
    .filter((c) => !row || askedOf(c)?.row === row)
}

// The sites a row's links are on.
export function sitesOf(world: World, table: Table, id: string): string[] {
  const values = world.records.get(id)?.record.values ?? {}
  const hosts = table.fields
    .filter((f) => f.kind === 'link')
    .flatMap((f) => {
      const v = values[f.slug]
      return typeof v === 'string' && URL.canParse(v) ? [new URL(v).host.replace(/^www\./, '')] : []
    })
  return [...new Set(hosts)]
}

// What the person looks at to decide: the fields and kinds of document named, as words, and a way to
// the whole row.
function shown(world: World, table: Table, id: string, fields: string[]): string {
  const values = world.records.get(id)?.record.values ?? {}
  const parts = fields.flatMap((name) => {
    const f = table.fields.find((x) => x.name.toLowerCase() === name.toLowerCase())
    const part = f
      ? undefined
      : world.shape.partsOf(table.id).find((p) => named(p.table.name, name))
    if (part) {
      // the rows that are part of it, a line each: what it is, then what it says
      const rel = part.table.fields.find((x) => x.id === part.field)
      const [title, said] = part.table.fields.filter((x) => x.kind === 'text' && !x.kept)
      const lines = world.records
        .list(part.table.id)
        .filter((r) => rel && [r.values[rel.slug]].flat().includes(id))
        .map((r) => {
          const say = (x: typeof title) => String((x && r.values[x.slug]) ?? '').trim()
          return `${say(title)}: ${say(said) || '(no answer)'}`
        })
      return [`**${part.table.name}**\n\n${lines.join('\n\n') || 'Nothing there.'}`]
    }
    if (!f) {
      // a kind of document its rows take: the files of it on the row, the newest first
      const files = world.rowFiles(id).filter((x) => x.kind?.toLowerCase() === name.toLowerCase())
      const links = files.map((x) => `[${x.file.name}](#/file/${x.file.hash})`)
      return [`**${name}**\n\n${links.join(', ') || 'Nothing there.'}`]
    }
    const v = values[f.slug]
    const list = (Array.isArray(v) ? v : [v]).filter(
      (x) => x !== null && x !== undefined && x !== '',
    )
    const words = list.map((x) => {
      if (f.kind === 'file') {
        const file = world.files.findFile(String(x))
        return file ? `[${file.name}](#/file/${file.hash})` : String(x)
      }
      if (f.kind === 'relation') {
        const r = world.records.get(String(x))
        return r
          ? `[${world.rowName(r.table, r.record.values) || 'a row'}](#/row/${String(x)})`
          : 'a row that is gone'
      }
      if (f.kind === 'link') return `[${String(x)}](${String(x)})`
      if (f.kind === 'money' && typeof x === 'object') {
        const m = x as { amount?: unknown; currency?: unknown }
        return `${String(m.amount ?? '')} ${String(m.currency ?? '')}`.trim()
      }
      return String(x)
    })
    return [
      `**${f.name}**\n\n${words.length ? words.join(f.kind === 'text' ? '\n\n' : ', ') : 'Nothing there.'}`,
    ]
  })
  return [...parts, `[Open ${table.name} row](#/row/${id})`].join('\n\n')
}

// What an answer leaves on the row: the values of the outcome by that name, the person's own press.
function leave(
  world: World,
  table: Table,
  row: string,
  step: StepFile,
  outcome: string,
  // as: the workflow, for what follows its work
  ctx: {
    actor: { kind: 'person' | 'automation'; id: string }
    run?: string
    card?: string
    as?: string
  },
): void {
  const sets = step.outcomes.find((o) => o.name.toLowerCase() === outcome.toLowerCase())?.sets
  if (!sets || !Object.keys(sets).length || !world.records.get(row)) return
  // a field that follows the work (auto) is the workflow's to move on from there, so their yes leaves
  // it as the workflow's; their no is the end of it, and theirs
  const auto = (table.written?.auto ?? []).map((x) => x.toLowerCase())
  const follows =
    outcome.toLowerCase() === step.asks?.yes.toLowerCase() &&
    Object.keys(sets).every((k) => auto.includes(k.toLowerCase()))
  const person = ctx.actor.kind === 'person' && !follows
  if (ctx.actor.kind === 'person' && follows)
    ctx = { ...ctx, actor: { kind: 'automation', id: ctx.as ?? step.name } }
  const name = world.rowName(table, world.records.get(row)?.record.values ?? {}) || 'a row'
  world.records.change(
    table.id,
    [
      {
        id: row,
        values: sets,
        provenance: person
          ? { kind: 'stated', source: { card: ctx.card ?? '' } }
          : { kind: 'computed', source: { formula: `${step.name}: ${outcome}` } },
      },
    ],
    {
      actor: ctx.actor,
      ...(person ? { user: ctx.actor.id } : {}),
      ...(ctx.run ? { run: ctx.run } : {}),
      ...(person
        ? { byHand: { words: `${outcome}: ${name}`, ...(ctx.card ? { card: ctx.card } : {}) } }
        : {
            moves: Object.fromEntries(
              Object.entries(sets).map(([f, v]) => [f.toLowerCase(), [v.toLowerCase()]]),
            ),
          }),
    },
  )
}

// Each card the person answered, taken up once: at their press, and by each tick where the workflow
// was busy with another run then. One run of a workflow at a time, so the next waits for this one.
export async function goOnAnswered(runner: AutomationRunner): Promise<void> {
  const world = runner.world
  leftBehind(world)
  answeredOnRow(world, runner.owner)
  for (const { id } of all<{ id: string }>(
    world.db,
    `SELECT id FROM cards WHERE json_extract(call, '$.tool') = ? AND used_at IS NULL
     AND state IN ('yes', 'no', 'answered') ORDER BY decided_at`,
    STEP_ASKS,
  )) {
    const card = world.cards.get(id)
    const asked = card ? askedOf(card) : null
    if (!card || !asked || card.usedAt) continue
    const a = automations(world).find((x) => x.id === asked.automation)
    const place = a ? runner.placeOf(a) : null
    const file = a && place ? runner.fileOf(a.id, place) : null
    const at = file?.steps.findIndex((s) => s.asks && s.name === asked.step) ?? -1
    const step = file?.steps[at]
    const got = world.records.get(asked.row)
    const table = world.shape.table(asked.table)
    if (!a || !file || !step || !table || got?.table.id !== table.id) {
      taken(world, id)
      continue // its workflow, its step or its row is gone: nothing goes on
    }
    const said = (card.answer ?? '').trim()
    const is = (x: string | null) => !!x && said.toLowerCase() === x.toLowerCase()
    const person = { kind: 'person' as const, id: card.decidedBy ?? runner.owner ?? '' }
    if (is(asked.no)) {
      taken(world, id)
      leave(world, table, asked.row, step, said, { actor: person, card: id, as: a.name })
      runner.notify()
      continue
    }
    // a question: their words are the answer, kept on its row as theirs
    const asks = asked.fills ? table.fields.find((f) => f.id === asked.fills) : undefined
    const yes = !!asks || is(asked.yes)
    if (asks && said && !card.usedAt && answerOn(world, asked.row, asks.slug) !== said)
      world.records.change(
        table.id,
        [
          {
            id: asked.row,
            values: { [asks.name]: said },
            provenance: { kind: 'stated', source: { card: id } },
          },
        ],
        {
          actor: person,
          user: person.id,
          byHand: { words: `${card.words} ${said}`, card: id },
        },
      )
    const back = yes ? -1 : file.steps.findIndex((s) => s.name === asked.change)
    if (!yes && back < 0) {
      // words where no step makes it again: said back, and asked once more as it is
      taken(world, id)
      askAbout(runner, a, step, [rowFor(world, table, asked.row)], card.run, actsAfter(file, at))
      continue
    }
    if (yes && at === file.steps.length - 1) {
      taken(world, id)
      leave(world, table, asked.row, step, asked.yes, { actor: person, card: id, as: a.name })
      continue
    }
    if (aloneIn(runner, a) ? onRow(world, a.id, asked.row) : busy(world, a.id)) continue
    taken(world, id)
    if (yes)
      leave(world, table, asked.row, step, asked.yes, { actor: person, card: id, as: a.name })
    const on: GoOn = {
      step: yes ? at + 1 : back,
      row: asked.row,
      card: id,
      ...(yes ? {} : { change: said }),
    }
    const out = await runner
      .runAutomation(a, { user: person.id, turn: null }, {}, { asked: true, on })
      .catch((err) => ({
        state: 'failed' as const,
        words: err instanceof Error ? err.message : String(err),
      }))
    // it stopped on the person's own word: said at once, with Run again from where it stopped
    if (out.state === 'failed' && !aloneIn(runner, a)) {
      runner.failures.set(a.id, config.limits().run_retries - 1)
      didNotFinish(runner, a, { run: out.words }, {}, null)
    }
  }
}

// A question they answered on its row, in the table, in place of its card: the card takes that
// answer, so the row goes on either way.
function answeredOnRow(world: World, owner: string | null): void {
  for (const { id } of all<{ id: string }>(
    world.db,
    `SELECT id FROM cards WHERE state = 'waiting' AND json_extract(call, '$.tool') = ?
     AND json_extract(call, '$.input.fills') IS NOT NULL`,
    STEP_ASKS,
  )) {
    const card = world.cards.get(id)
    const asked = card ? askedOf(card) : null
    const got = asked ? world.records.get(asked.row) : undefined
    const f = got?.table.fields.find((x) => x.id === asked?.fills)
    const said = asked && f ? answerOn(world, asked.row, f.slug) : ''
    const by = got && f ? got.record.provenance[f.slug] : undefined
    if (!card || !said || by?.kind !== 'stated') continue
    world.cards.answer(id, said, { kind: 'person', id: card.user ?? owner ?? '' })
  }
}

// Whether a step after one wakes an agent.
export const actsAfter = (file: { steps: StepFile[] }, at: number): boolean =>
  file.steps.slice(at + 1).some((s) => !!s.wakes)

const rowFor = (world: World, table: Table, id: string): RowOut => ({
  id,
  table: table.name,
  name: world.rowName(table, world.records.get(id)?.record.values ?? {}) || 'A row',
  values: {},
})

const taken = (world: World, card: string) =>
  exec(world.db, 'UPDATE cards SET used_at = ? WHERE id = ?', now(), card)

const busy = (world: World, automation: string): boolean =>
  !!one(world.db, "SELECT 1 FROM runs WHERE automation_id = ? AND state = 'running'", automation) ||
  !!world.tasks.openOfAutomation(automation)

const listed = (s: string[]): string =>
  s.length > 5 ? `${s.slice(0, 5).join(', ')} and ${s.length - 5} more` : s.join(', ')

// The rows a step that asks puts to the person: those of its table the run was started on or its
// steps added and changed, but one a step before could not do.
export function rowsToAsk(
  world: World,
  a: Automation,
  step: StepFile,
  run: string | null,
  given: Record<string, unknown>,
  handed: Handed,
): RowOut[] {
  const table = tableNamed(world, a, step.on ?? '')
  const failed = new Set(
    all<{ data: string }>(world.db, 'SELECT data FROM runs WHERE parent = ?', run).flatMap((r) =>
      (parse<{ rows?: { id: string; ok: boolean | null }[] }>(r.data, {}).rows ?? [])
        .filter((x) => !x.ok)
        .map((x) => x.id),
    ),
  )
  const rows = [
    ...(Array.isArray(given.rows) ? (given.rows as RowOut[]) : []),
    ...handed.changed,
    ...handed.added,
  ].filter((r) => r.table === table?.name && !failed.has(r.id))
  return [...new Map(rows.map((r) => [r.id, r])).values()]
}

export const tableOfRow = (world: World, row: string): [string, string][] => {
  const got = world.records.get(row)
  return got ? [[row, got.table.id]] : []
}
// What every step of a run on a row the person answered about is handed: the row they approved, or
// their words of what to change; and the row itself where it starts at the first step.
export function givenOn(world: World, on: GoOn): Record<string, unknown> {
  const row = rowOut(world, on.row)
  return {
    ...(on.change ? { change: on.change } : { approved: row ? [row] : [] }),
    ...(row && on.step === 0 ? { rows: [row] } : {}),
  }
}

// The approved rows whose page was sent by an agent's step, by what code kept of it: the picture put
// on the row as its button was pressed (engine/approved.ts), never the agent's word.
export const sentIn = (world: World, task: string, rows: RowOut[]): RowOut[] => {
  const on = new Set(
    world
      .lines({ turnPrefix: `task:${task}:`, kinds: ['filed'] })
      .filter((l) => l.words.startsWith(`Filed ${SENT}`))
      .map((l) => (l.data as { record?: string }).record),
  )
  return rows.filter((r) => on.has(r.id))
}

export const onOf = (world: World, run: string): GoOn | undefined =>
  parse<{ on?: GoOn }>(
    one<{ data: string }>(world.db, 'SELECT data FROM runs WHERE id = ?', run)?.data ?? '{}',
    {},
  ).on
