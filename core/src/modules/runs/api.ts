import { type ExtractSpec, FIRM } from '@alpha/connector-sdk'
import { type Ask, inReadingOrder, type ReadSpec, readInto } from '../../files/reading.ts'
import { decide, factsOf, type GateInput } from '../../gates/gates.ts'
import { dayOf, dayOfWhen } from '../../world/day.ts'
import { all } from '../../world/db.ts'
import { Refused } from '../../world/kinds.ts'
import { type Field, findField, type Table } from '../../world/shape/index.ts'
import { matching } from '../../world/tabs/reads.ts'
import { automations, nextRun, shownAutomations } from '../automations.ts'
import { type JudgeSpec, judge } from '../judging.ts'
import { verdictOf } from './judge-lines.ts'
import type { AutomationRunner } from './runner.ts'
import { noteRead, tabCalls } from './tab-calls.ts'
import type { RunFor, RunPlace } from './types.ts'
import { connectorsOf, type Walls } from './walls.ts'

// Whose sign-ins a run reads with: the person it runs for, else the module's owner, else the firm's.
const readerFor = (runner: AutomationRunner, who: RunFor) => who.user ?? runner.owner ?? FIRM

export function api(
  runner: AutomationRunner,
  module: RunPlace,
  label: string,
  runId: string,
  who: RunFor,
  automationId: string | null,
  walls: Walls | null = null,
) {
  const actor = { kind: 'automation' as const, id: label }
  // what the run's asks spend is the run's, under its automation and module
  const spending =
    (ask: Ask): Ask =>
    async (prompt, schema) => {
      const out = await ask(prompt, schema)
      runner.world.spend.add(
        { kind: 'run', run: runId, module: module.id, automation: label },
        out.uses ?? [],
      )
      return out
    }
  const ctx = { actor, run: runId }
  const within = (): string[] => (module.id ? runner.world.shape.within(module.id) : [])
  // a kit's tables and fields as its code names them: by their lasting keys, the names the kit gave
  // them, whatever the person calls them now; its module's first, then any (rules M5)
  const tableOf = (name: unknown): Table => {
    const n = String(name)
    const mine = new Set(within())
    const all = runner.world.shape.tables()
    const t =
      all.find((x) => x.key === n && mine.has(x.module.id)) ??
      all.find((x) => x.key === n) ??
      runner.world.shape.table(n)
    if (!t) throw new Refused(`There is no table called ${n}.`)
    return t
  }
  const named = (f: Field) => f.key ?? f.name
  const walled = (t: Table, names: Set<string>) =>
    names.has(t.name.toLowerCase()) || (!!t.key && names.has(t.key.toLowerCase()))
  // the walls: a refusal is a step of the run, so Activity says what was refused and why
  const refuse = (why: string): never => {
    runner.world.line({
      actor,
      kind: 'run_step',
      words: `Refused: ${why}`,
      run: runId,
      module: module.id,
    })
    throw new Refused(why)
  }
  const readable = (t: Table): Table => {
    if (walls?.reads && !walled(t, walls.reads))
      refuse(
        `${label} may not read ${t.name}: it is neither ${module.name}'s own table nor one it names in uses (the module tool, set uses: ${t.module.name} with ${t.name}).`,
      )
    return t
  }
  // an agent's check only looks: it decides whether to wake the agent, and the agent does the work
  const looking = (what: string): void => {
    if (walls?.kind === 'check') refuse(`A check only looks, so it cannot ${what}.`)
  }
  const writable = (t: Table): Table => {
    looking(`write to ${t.name}`)
    if (walls && !walled(t, walls.touches))
      refuse(
        walls.kind === 'try'
          ? `${label} may write only ${module.name}'s own tables, not ${t.name}.`
          : `${label} does not touch ${t.name}: its file says touches: [${[...walls.touches].join(', ') || 'nothing'}].`,
      )
    // a write stays inside the module whatever the file says
    if (!within().includes(t.module.id)) refuse(`${t.name} is not one of ${module.name}'s tables.`)
    return t
  }
  // a connector the run may read through: one its kit names in uses
  const usable = (connector: string): string => {
    const name = connector.toLowerCase()
    if (!(walls?.connectors ?? connectorsOf(module.dir)).has(name))
      refuse(
        `${label} may not read through ${connector}: ${module.name} does not name it in uses (the module tool, set uses: connector ${connector}).`,
      )
    return name
  }
  // the firm's boundaries hold on a script's writes as on any call (rules K1, K2): its run is on
  // its own, in its table's module, with its automation. A Never refuses the write; an Ask first puts
  // it on a card, and the run goes again on the person's yes.
  const bounded = (t: Table, keys: string[]): void => {
    const fields = [
      ...new Set(
        keys.flatMap((k) => {
          try {
            return [findField(t, k, true)]
          } catch {
            return []
          }
        }),
      ),
    ]
    const preview = `Let ${label} change ${fields.length ? fields.map((f) => f.name).join(', ') : 'rows'} in ${t.name}?`
    const input: GateInput = {
      call: {
        tool: 'script_write',
        input: { script: label, table: t.id, fields: fields.map((f) => f.id).sort() },
      },
      effect: 'write',
      preview,
      restsOn: [`a run of ${label}`],
      actor,
      user: who.user,
      turn: who.turn,
      module: t.module.id,
      table: t.id,
      fields: fields.map((f) => f.id),
      automation: automationId,
      onItsOwn: true,
      run: runId,
    }
    // only the person's own Never and Ask first: what Alpha noticed never holds up a run
    const lines = runner.world.rules.judge(factsOf(input))
    if (!lines.never && !lines.ask) return
    const verdict = decide(runner.world, input)
    if (!verdict.pass)
      refuse(
        verdict.card
          ? `${preview.replace(/\?$/, '')}: your boundary asks first, so it waits for your yes on a card.`
          : verdict.reason,
      )
  }
  const affecting = (call: string): void => {
    if (walls?.effects && !walls.effects.has(call))
      refuse(
        `${label} may not ${call}: its file names no such effect (effects: [${[...walls.effects].join(', ') || 'none'}]).`,
      )
  }
  return {
    'rows.list': async (p: Record<string, unknown>) => {
      const t = readable(tableOf(p.table))
      const keys = runner.world.records.itemKeys(t.id)
      // values by the field's name for the kit's code, as land and compute take them
      const names = new Map(t.fields.map((f) => [f.slug, named(f)]))
      // only the rows that hold the values asked (api 6), kept as the question for a tab's maker
      const read = {
        table: t.id,
        match: p.match && typeof p.match === 'object' ? (p.match as Record<string, unknown>) : {},
      }
      noteRead(runner, runId, read)
      return matching(runner.world, read).map((r) => ({
        id: r.id,
        table: t.key ?? t.name, // for a tab's sources (alpha.source.row, .sum)
        key: keys.get(r.id) ?? null,
        updatedAt: r.updatedAt,
        values: Object.fromEntries(
          Object.entries(r.values).map(([k, v]) => [names.get(k) ?? k, v]),
        ),
        // a computed value's note as it was written, so a script can tell when its sum changed
        notes: Object.fromEntries(
          Object.entries(r.provenance)
            .filter(([, pv]) => pv.kind === 'computed' && pv.source.note)
            .map(([k, pv]) => [names.get(k) ?? k, pv.source.note]),
        ),
      }))
    },
    ...tabCalls({ runner, runId, tableOf, readable, named, spending, looking }),
    'rows.land': async (p: Record<string, unknown>) => {
      const t = writable(tableOf(p.table))
      const items = (Array.isArray(p.items) ? p.items : []) as {
        key: string
        row?: string // a row already there, by its id
        values: Record<string, unknown>
        url?: string
        places?: Record<
          string,
          {
            file: string
            sheet?: string
            cell?: string
            page?: number
            line?: number
            box?: [number, number, number, number]
          }
        >
      }[]
      for (const i of items)
        if (i.url !== undefined && !/^https?:\/\//.test(String(i.url)))
          throw new Refused(
            `A row's url is the page it was read from, a web link; ${String(i.url)} is not one.`,
          )
      bounded(
        t,
        items.flatMap((i) => Object.keys(i.values ?? {})),
      )
      return runner.world.records.land(
        t.id,
        items,
        { connector: `automation:${label}`, account: module.name },
        ctx,
      )
    },
    // the documents filed in the world, each with the rows it sits on, and one's cells or
    // lines with their places
    'documents.list': async () =>
      runner.world.files.documents().map((d) => ({
        file: d.fileHash,
        name: runner.world.files.file(d.fileHash)?.name ?? d.title,
        title: d.title,
        kind: d.kind,
        pieces: d.chunks,
        rows: runner.world.rowsOfFile(d.fileHash).map((r) => ({
          table: runner.world.shape.table(r.table)?.name ?? r.table,
          row: r.record,
          kind: r.kind,
        })),
      })),
    // a filed document put on a row of the module's own tables (the deal it is about)
    'documents.place': async (p: Record<string, unknown>) => {
      const t = writable(tableOf(p.table))
      if (!within().includes(t.module.id))
        throw new Refused(`${t.name} is not one of ${module.name}'s tables.`)
      const rec = runner.world.records.get(String(p.row))
      if (rec?.table.id !== t.id) throw new Refused(`${t.name} has no row ${String(p.row)}.`)
      const placed = runner.world.placeFile(
        String(p.file),
        rec.record.id,
        p.kind ? String(p.kind) : null,
        ctx,
      )
      runner.notify()
      return { file: placed.file.hash, row: placed.record, kind: placed.kind }
    },
    // the model reads a document into the values the script names, each with the place it
    // was read from; what is not found where it is cited comes back as not given
    'documents.extract': async (p: Record<string, unknown>) => {
      looking('ask the model to read a document')
      const d = runner.world.files.document(String(p.file))
      if (!d) throw new Refused('That document is not filed, or not read yet.')
      const chunks = runner.world.files.chunks(d.id)
      const pieces = d.kind === 'pdf' ? inReadingOrder(chunks) : chunks
      const name = runner.world.files.file(d.fileHash)?.name ?? d.title
      const out = await readInto(p.spec as ReadSpec, pieces, spending(runner.ask))
      runner.tokens.set(runId, (runner.tokens.get(runId) ?? 0) + out.tokens)
      const found =
        Object.values(out.values).filter(Boolean).length +
        Object.values(out.lists).reduce((n, l) => n + l.length, 0)
      runner.world.line({
        actor,
        kind: 'run_step',
        words: `Read ${name}: ${found} found${out.dropped.length ? `; ${out.dropped.length} left out, not found where cited` : ''}.`,
        data: { file: d.fileHash, dropped: out.dropped, tokens: out.tokens },
        run: runId,
        module: module.id,
      })
      runner.notify()
      return { values: out.values, lists: out.lists, dropped: out.dropped }
    },
    // the person's people (or companies), each with how to reach them, where they work, the
    // plain numbers of their contact, and the rows of the person's modules that name them
    'people.list': async (p: Record<string, unknown>) => {
      const kind = p.kind === 'company' ? 'company' : 'person'
      const named = runner.world.people.namings()
      const born = new Map(
        all<{ id: string; created_at: string }>(
          runner.world.db,
          'SELECT id, created_at FROM people WHERE merged_into IS NULL',
        ).map((r) => [r.id, r.created_at]),
      )
      return runner.world.people.list(kind).map((x) => ({
        ...x,
        since: born.get(x.id) ?? null,
        named: named.get(x.id) ?? [],
      }))
    },
    // the model sorts items into the groups the person named, each with why; nothing is kept
    // from it until the script lands rows the person then decides
    judge: async (p: Record<string, unknown>) => {
      looking('ask the model to sort things')
      const out = await judge(p as unknown as JudgeSpec, spending(runner.judgeAsk))
      runner.tokens.set(runId, (runner.tokens.get(runId) ?? 0) + out.tokens)
      const sorted = out.judged.filter((j) => j.group).length
      runner.world.line({
        actor,
        kind: 'run_step',
        words: `Sorted ${out.judged.length} into the groups given: ${sorted} placed.`,
        data: { tokens: out.tokens },
        run: runId,
        module: module.id,
      })
      runner.notify()
      return out.judged
    },
    // rows of the module's own tables put to the person on one card, with the choices given
    review: async (p: Record<string, unknown>) => {
      looking('put rows to the person')
      const t = writable(tableOf(p.table))
      if (!within().includes(t.module.id))
        throw new Refused(`${t.name} is not one of ${module.name}'s tables.`)
      const card = runner.reviews.open(
        {
          words: String(p.words ?? '').trim() || `Rows of ${t.name} for you to decide`,
          table: t,
          field: p.field ? findField(t, String(p.field), true).name : '',
          choices: Array.isArray(p.choices) ? p.choices.map(String) : [],
          rows: Array.isArray(p.rows) ? p.rows.map(String) : [],
          note: p.note ? String(p.note) : null,
        },
        { automation: label, module: module.id as string, run: runId },
      )
      runner.notify()
      return { card: card.id }
    },
    // an email drafted for the person's yes (or sent at once under a standing permission)
    'draft.email': async (p: Record<string, unknown>) => {
      affecting('draft.email')
      if (!runner.drafts) throw new Refused('Drafts are not set up in this core.')
      const about = p.about as { table?: unknown; row?: unknown } | undefined
      const t = about ? tableOf(about.table) : null
      const out = await runner.drafts.propose(
        {
          automation: label,
          module: module.id as string,
          kind: String(p.kind ?? 'email'),
          key: p.key ? String(p.key) : null,
          connector: p.connector ? String(p.connector) : null,
          message: {
            to: String(p.to ?? ''),
            ...(p.cc ? { cc: String(p.cc) } : {}),
            subject: String(p.subject ?? ''),
            body: String(p.body ?? ''),
          },
          about: t && about ? { table: t.id, row: String(about.row) } : null,
          note: p.note ? String(p.note) : null,
        },
        runId,
      )
      runner.notify()
      return out
    },
    'documents.read': async (p: Record<string, unknown>) => {
      const d = runner.world.files.document(String(p.file))
      if (!d) throw new Refused('That document is not filed, or not read yet.')
      return runner.world.files.chunks(d.id).map((c) => ({ ...c.position, words: c.words }))
    },
    // what Alpha judged of a row against a line it judges on its own (judge-lines.ts)
    'rows.judged': async (p: Record<string, unknown>) =>
      verdictOf(runner.world, String(p.line), String(p.row)),
    'rows.compute': async (p: Record<string, unknown>) => {
      const t = writable(tableOf(p.table))
      // what the person said stands: a script computes only the rest
      const got = runner.world.records.get(String(p.id))
      const said = got && got.table.id === t.id ? got.record.provenance : {}
      const stated = new Set(t.fields.filter((f) => said[f.slug]?.kind === 'stated').map(named))
      const given = (p.values ?? {}) as Record<string, unknown>
      const values = Object.fromEntries(Object.entries(given).filter(([k]) => !stated.has(k)))
      const formula = (p.formula ?? {}) as Record<string, string>
      const notes = (p.notes ?? {}) as Record<string, string>
      // what the script works out for a value the person typed over is kept beside theirs
      const beside = Object.fromEntries(
        Object.entries(given)
          .filter(([k]) => stated.has(k))
          .map(([k, v]) => [
            k,
            {
              value: v,
              ...(formula[k] ? { formula: formula[k] } : {}),
              ...(notes[k] ? { note: String(notes[k]) } : {}),
            },
          ]),
      )
      if (Object.keys(beside).length)
        runner.world.records.keepBeside(t.id, String(p.id), beside, true)
      if (!Object.keys(values).length) return null
      bounded(t, Object.keys(values))
      const perField = Object.fromEntries(
        Object.keys(values).map((k) => [
          k,
          {
            kind: 'computed' as const,
            source: {
              formula: formula[k] ?? `${label}`,
              inputs: [],
              ...(notes[k] ? { note: String(notes[k]) } : {}),
            },
          },
        ]),
      )
      runner.world.records.change(
        t.id,
        [
          {
            id: String(p.id),
            values,
            provenance: { kind: 'computed', source: { formula: label } },
            per_field: perField,
          },
        ],
        ctx,
      )
      return null
    },
    // the connections of a connector the kit names in its uses, and one read through one of them:
    // never a change, which the connector service refuses whatever the kit asks
    'connections.list': async (p: Record<string, unknown>) => {
      const name = usable(String(p.connector ?? ''))
      return runner.connections?.list(name) ?? []
    },
    'connections.read': async (p: Record<string, unknown>) => {
      affecting('connections.read')
      const reads = runner.connections
      if (!reads) return refuse('No connection can be read where this runs.')
      const conn = runner.world.connections.get(String(p.connection ?? ''))
      if (!conn) return refuse(`There is no connection ${String(p.connection)}.`)
      usable(conn.connector)
      const input = (p.input && typeof p.input === 'object' ? p.input : {}) as Record<
        string,
        unknown
      >
      return reads.read(conn.id, String(p.read ?? ''), input, who.user)
    },
    'browser.open': async (p: Record<string, unknown>) => {
      affecting('browser.open')
      runner.reach(module, String(p.url), runId, who)
      return runner.browse(module, String(p.url), label, runId, automationId, who, () =>
        runner.engine().as(readerFor(runner, who)).open(String(p.url)),
      )
    },
    'browser.extract': async (p: Record<string, unknown>) => {
      affecting('browser.extract')
      runner.reach(module, String(p.url), runId, who)
      return runner.browse(module, String(p.url), label, runId, automationId, who, () =>
        runner
          .engine()
          .as(readerFor(runner, who))
          .extract(String(p.url), p.spec as ExtractSpec),
      )
    },
    // What is worth the person's attention: a line in their stream (Home).
    tell: async (p: Record<string, unknown>) => {
      looking('tell the person anything')
      const words = String(p.words ?? '').trim()
      if (!words) throw new Refused('tell needs words.')
      const about = p.about as
        | {
            table?: unknown
            rows?: unknown
            choice?: { field?: unknown; value?: unknown; label?: unknown }
          }
        | undefined
      let rows: {
        table: string
        rows: string[]
        choice?: { field: string; value: string; label: string }
      } | null = null
      if (about) {
        const t = tableOf(about.table)
        const ids = Array.isArray(about.rows) ? about.rows.map(String) : []
        const choice = about.choice
          ? {
              field: String(about.choice.field),
              value: String(about.choice.value),
              label: String(about.choice.label ?? about.choice.value),
            }
          : undefined
        if (choice) {
          const f = findField(t, choice.field, true)
          if (f.kind !== 'choice' || !f.choices.includes(choice.value))
            throw new Refused(`${choice.value} is not one of ${t.name}'s ${choice.field} choices.`)
          choice.field = f.name
        }
        rows = { table: t.id, rows: ids, ...(choice ? { choice } : {}) }
      }
      runner.world.line({
        actor,
        kind: 'told',
        words: `${label}: ${words}`,
        data: { automation: label, ...(rows ? { about: rows } : {}) },
        run: runId,
        module: module.id,
        user: who.user ?? runner.owner,
      })
      runner.notify()
      return null
    },
    // The journal's lines since a moment, for an automation that notices what was said (Watson).
    'journal.list': async (p: Record<string, unknown>) => {
      const w = runner.world
      const me = automationId ? automations(w).find((a) => a.id === automationId) : undefined
      const since =
        typeof p.since === 'string' && p.since
          ? p.since
          : (me?.lastRunAt ?? new Date(Date.now() - 86_400_000).toISOString())
      const kinds =
        Array.isArray(p.kinds) && p.kinds.length ? p.kinds.map(String) : ['said', 'replied']
      const limit = Math.min(Number(p.limit) || 200, 500)
      return w
        .lines({ kinds })
        .filter((l) => l.at > since)
        .slice(-limit)
        .map((l) => ({
          id: l.id,
          at: l.at,
          who: l.actor.id ? `${l.actor.kind} ${l.actor.id}` : l.actor.kind,
          kind: l.kind,
          words: l.words,
          turn: l.turn ?? null,
        }))
    },
    // What the person's Home shows today, for an automation that speaks for Alpha (Morning).
    'home.today': async () => {
      const w = runner.world
      const now = Date.now()
      // today and each due on the person's own day
      const day = dayOf(new Date(now))
      const open = w.tasks.list({ open: true })
      const due = open
        .filter((t) => t.due && dayOfWhen(t.due) <= day)
        .map((t) => ({
          id: t.id,
          title: t.title,
          due: t.due,
          overdue: dayOfWhen(t.due ?? '') < day,
        }))
      const quiet = open
        .filter((t) => !t.due && now - Date.parse(t.updatedAt) >= 7 * 86_400_000)
        .map((t) => ({ id: t.id, title: t.title, since: t.updatedAt.slice(0, 10) }))
      const counts = w.tasks.counts()
      const cards = w.cards
        .waiting(runner.owner ?? undefined)
        .map((c) => ({ id: c.id, words: c.words }))
      const names = new Map(automations(w).map((a) => [a.id, a.name]))
      const modules = new Map(w.shape.modules().map((m) => [m.id, m.name]))
      const since = new Date(now - 86_400_000).toISOString()
      const changed = runner
        .runs(200)
        .filter((r) => r.startedAt > since && r.state !== 'running' && r.words)
        .map((r) => ({
          name: r.automation ? (names.get(r.automation) ?? 'A try') : 'A try',
          words: r.words ?? '',
          state: r.state,
          at: r.endedAt ?? r.startedAt,
        }))
      // the runs to come, the asking automation's own left out
      const coming = shownAutomations(w)
        .filter((a) => a.state === 'on' && a.id !== automationId)
        .flatMap((a) => {
          const next = nextRun(a.trigger, a.lastRunAt, now)
          return next
            ? [
                {
                  name: a.name,
                  module: a.module ? (modules.get(a.module) ?? '') : '',
                  at: next.toISOString(),
                },
              ]
            : []
        })
        .sort((a, b) => a.at.localeCompare(b.at))
      return {
        date: day,
        tasks: { open: counts.open, overdue: counts.overdue, today: counts.today, due, quiet },
        cards,
        changed,
        coming,
      }
    },
    log: async (p: Record<string, unknown>) => {
      runner.world.line({
        actor,
        kind: 'run_step',
        words: String(p.words ?? ''),
        run: runId,
        module: module.id,
      })
      runner.notify()
      return null
    },
  }
}
