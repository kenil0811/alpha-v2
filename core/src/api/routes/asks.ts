// What waits for the person at a workflow's step that asks (docs/rules.md, W17), laid out for its
// own screen: the row's fields, its documents and the rows that are part of it, in the order the
// step says. The answer itself goes through the card, as from anywhere else (routes/cards.ts).
import { findInPdf } from '@alpha/connector-files'
import { z } from 'zod'
import { automations, type StepFile } from '../../modules/automations.ts'
import { askedOf, waitingOn } from '../../modules/runs/asks.ts'
import type { Card } from '../../world/cards.ts'
import type { Table } from '../../world/shape/index.ts'
import { askSteps } from '../ask-steps.ts'
import type { AskGroup, AskItemView, AskListView, AskShown, FoundLines } from '../ask-types.ts'
import type { Ctx } from '../ctx.ts'
import { fileOfWorkflow } from '../workflow-view.ts'
import { isPdf } from './row-draws.ts'
import { fieldViews } from './rows.ts'

const same = (a: string, b: string | null | undefined) => a.toLowerCase() === b?.toLowerCase()

export function registerAsks(ctx: Ctx): void {
  const { app, world, user } = ctx
  const fieldView = fieldViews(world.shape)

  app.get('/api/asks', async (req): Promise<AskListView> => {
    const q = z.object({ automation: z.string(), step: z.string() }).parse(req.query)
    const a = automations(world).find((x) => x.id === q.automation)
    const step = a && fileOfWorkflow(world, a)?.steps.find((s) => s.name === q.step && s.asks)
    if (!a?.module || !step) return { step: null, does: [], items: [] }
    const cards = waitingOn(world, a.id, step.name).filter((c) => !c.user || c.user === user.id)
    return {
      step:
        askSteps(world, a.module).find((s) => s.automation === a.id && s.step === step.name) ??
        null,
      does: step.does,
      items: cards.flatMap((c) => itemOf(step, c) ?? []),
    }
  })

  // Where sentences stand in a PDF, for the marks on its page: what moved or changed in it.
  app.post('/api/files/:hash/find', async (req, reply): Promise<FoundLines[] | undefined> => {
    const { hash } = z.object({ hash: z.string() }).parse(req.params)
    const { words } = z.object({ words: z.array(z.string().max(2_000)).max(60) }).parse(req.body)
    const f = world.files.file(hash)
    if (!f || !world.files.mayOpen(hash, user.id))
      return reply.code(404).send({ problem: 'That file is not there.' })
    return isPdf(f) ? findInPdf(world.files.path(hash), words, world.paths.envs) : []
  })

  function itemOf(step: StepFile, card: Card): AskItemView | null {
    const asked = askedOf(card)
    const got = asked ? world.records.get(asked.row) : undefined
    const asks = step.asks
    if (!asked || !got || !asks) return null
    const t = got.table
    const values = got.record.values
    const ticks = t.fields.find((f) => asks.ticks && same(f.name, asks.ticks))
    const shows = asks.shows.flatMap((name) => shownOf(t, asked.row, values, name) ?? [])
    return {
      card: card.id,
      row: asked.row,
      table: { id: t.id, name: t.name },
      name: card.words,
      yes: asked.yes,
      no: asked.no,
      change: asked.change,
      sites: asked.sites ?? [],
      options: asked.fills ? card.options.filter((o) => o !== asked.no) : [],
      tick: ticks
        ? { field: ticks.name, on: !/^no$/i.test(String(values[ticks.slug] ?? '')) }
        : null,
      shows,
      names: namesIn(shows),
    }
  }

  function shownOf(
    t: Table,
    row: string,
    values: Record<string, unknown>,
    name: string,
  ): AskShown | null {
    const f = t.fields.find((x) => same(x.name, name))
    if (f) {
      const of = f.kind === 'relation' ? world.shape.table(f.relatesTo ?? '')?.name : undefined
      const value = values[f.slug] ?? null
      return { kind: 'field', field: fieldView(f), value, ...(of ? { of } : {}) }
    }
    if (t.documents?.some((d) => same(d, name)))
      return {
        kind: 'files',
        name,
        files: world
          .rowFiles(row)
          .filter((x) => x.kind && same(x.kind, name))
          .map((x) => ({ hash: x.file.hash, name: x.file.name, pdf: isPdf(x.file) })),
      }
    const part = world.shape.partsOf(t.id).find((p) => same(p.table.name, name))
    return part ? partOf(part.table, part.field, row) : null
  }

  // A part's rows: each its name and the text field after it, in the groups its first choice makes.
  function partOf(t: Table, relation: string, row: string): AskShown {
    const rel = t.fields.find((f) => f.id === relation)
    const [title, said] = t.fields.filter((f) => f.kind === 'text' && !f.kept)
    const by = t.fields.find((f) => f.kind === 'choice' && !f.tags && !f.kept)
    const rows = world.records
      .list(t.id)
      .filter((r) => rel && [r.values[rel.slug]].flat().includes(row))
    const group = (name: string | null, fold: boolean): AskGroup => ({
      name,
      fold,
      items: rows
        .filter((r) => !by || (r.values[by.slug] ?? null) === name)
        .map((r) => ({
          row: r.id,
          name: title ? String(r.values[title.slug] ?? '') : world.rowName(t, r.values),
          field: said?.name ?? '',
          words: said ? String(r.values[said.slug] ?? '') : '',
        })),
    })
    const names = by ? [...by.choices, null] : [null]
    return {
      kind: 'part',
      table: { id: t.id, name: t.name },
      groups: names
        .map((n) => group(n, !!by && by.choices.length > 1 && n === by.choices.at(-1)))
        .filter((g) => g.items.length),
    }
  }

  function namesIn(shows: AskShown[]): Record<string, string> {
    const out: Record<string, string> = {}
    for (const s of shows) {
      if (s.kind !== 'field') continue
      for (const id of [s.value].flat()) {
        if (s.field.kind === 'person' && typeof id === 'string')
          Object.assign(out, world.people.names([id]))
        if (s.field.kind !== 'relation' || typeof id !== 'string') continue
        const r = world.records.get(id)
        out[id] = r ? world.rowName(r.table, r.record.values) || 'A row' : 'A row that is gone'
      }
    }
    return out
  }
}
