// The tabs Alpha draws itself on a row (the kit format's A tab Alpha draws): a document with a box to
// ask for a change of it, and the answers a form takes, with the workflow's yes at the foot. What is
// answered here goes through the cards its workflow opened, as from anywhere else.
import type { Drawn } from '@alpha/kit-sdk'
import { z } from 'zod'
import { SENT } from '../../modules/runs/asks.ts'
import { Refused } from '../../world/kinds.ts'
import type { Table } from '../../world/shape/index.ts'
import { tabsOn } from '../../world/tabs/store.ts'
import type { World } from '../../world/world.ts'
import type { DrawnBrief, DrawnDocument, DrawnThread, DrawnView } from '../ask-types.ts'
import type { Ctx } from '../ctx.ts'
import {
  answersOn,
  askOn,
  fieldOf,
  type Got,
  keepDefault,
  partRows,
  same,
  text,
} from '../drawn-answers.ts'

export const isPdf = (f: { mime: string; name: string }) =>
  f.mime === 'application/pdf' || /\.pdf$/i.test(f.name)

export function drawnOn(world: World, row: string, d: Drawn, module: string): DrawnView {
  const got = world.records.get(row)
  if (!got) throw new Refused('That row is not there.', 'gone')
  const values = got.record.values
  if (d.as === 'brief') return brief()
  if (d.as === 'document') return document()
  if (d.as === 'thread') return thread()
  return answersOn(world, got, d, isOver())

  function document(): DrawnDocument {
    const kind = d.document ?? ''
    const file = world.rowFiles(row).find((x) => x.kind && same(x.kind, kind))?.file
    return {
      as: 'document',
      kind,
      file: file ? { hash: file.hash, name: file.name, pdf: isPdf(file) } : null,
      beside: said(),
      change: isOver() ? null : askOn(world, module, d.change),
      picks: picks(),
    }
  }

  function brief(): DrawnBrief {
    const t = got?.table as Table
    const rel = fieldOf(t, d.whole?.through)
    const at = rel ? [values[rel.slug] ?? []].flat()[0] : undefined
    const there = at ? world.records.get(String(at)) : undefined
    const f = there && fieldOf(there.table, d.whole?.field)
    const words = f ? text(there.record.values[f.slug]) : ''
    return {
      as: 'brief',
      parts: said(),
      whole: f && words ? { name: f.name, words } : null,
    }
  }

  // The fields named in beside that hold something.
  function said(): { name: string; words: string }[] {
    return d.beside.flatMap((name) => {
      const f = fieldOf(got?.table as Table, name)
      const words = f ? text(values[f.slug]) : ''
      return f && words ? [{ name: f.name, words }] : []
    })
  }

  // The ones to start from: the rows of the setup table named, each by its name and what it is good for.
  function picks(): DrawnDocument['picks'] {
    const p = d.picks
    if (!p || isOver()) return null
    const t = world.shape
      .tables(module)
      .find((x) => same(x.key ?? x.name, p.table) || same(x.name, p.table))
    const on = fieldOf(got?.table as Table, p.on)
    if (!t) return null
    const about = fieldOf(t, p.about)
    return {
      options: world.records.list(t.id).map((r) => ({
        id: r.id,
        name: world.rowName(t, r.values) || 'A row',
        about: about ? text(r.values[about.slug]) : '',
      })),
      on: on ? ([values[on.slug] ?? []].flat().map(String)[0] ?? null) : null,
      use: askOn(world, module, p.button),
      keep: askOn(world, module, p.keep),
    }
  }

  // It has gone out: what is on the tab is read, not changed.
  function isOver(): boolean {
    return Object.entries(d.over).some(([name, any]) => {
      const f = fieldOf((got as { table: Table }).table, name)
      return !!f && any.some((v) => same(v, text(values[f.slug])))
    })
  }

  function thread(): DrawnThread {
    const { t, rows } = partRows(world, got as Got, d.part)
    const f = (name: string | undefined) => (t ? fieldOf(t, name) : undefined)
    const say = (r: (typeof rows)[number], name: string | undefined) => {
      const x = f(name)
      return x ? text(r.values[x.slug]) : ''
    }
    const kind = f(d.says?.kind)
    const messages = rows
      .map((r) => {
        const is = say(r, d.says?.kind)
        return {
          row: r.id,
          title: say(r, d.says?.title),
          at: say(r, d.says?.at) || null,
          from: say(r, d.says?.from),
          words: say(r, d.says?.words),
          kind: is || null,
          tone: kind?.tones[is] ?? null,
          whole: say(r, d.says?.whole),
          link: say(r, d.says?.link) || null,
        }
      })
      .sort((a, b) => String(b.at).localeCompare(String(a.at)))
    const sent = world
      .rowFiles(row)
      .filter((x) => x.file.name.startsWith(SENT))
      .map((x) => ({
        hash: x.file.hash,
        on: x.file.name.slice(SENT.length).replace(/\.\w+$/, ''),
        at: x.placedAt,
      }))
    return { as: 'thread', messages, sent }
  }
}

export function registerRowDraws(ctx: Ctx): void {
  const { app, world, user, engine } = ctx
  app.get('/api/rows/:row/drawn', async (req): Promise<DrawnView> => {
    const { row } = z.object({ row: z.string() }).parse(req.params)
    const { tab } = z.object({ tab: z.string() }).parse(req.query)
    const t = tabsOn(world, row).find((x) => x.id === tab)
    if (!t?.draws) throw new Refused('That tab is not on this row.', 'gone')
    return drawnOn(world, row, t.draws, t.module.id)
  })

  // Save as default: an answer on an answers tab kept where the answers that are the same every time
  // are, as the person's own; the next form is answered with it.
  app.post('/api/rows/:row/drawn/default', async (req) => {
    const { row } = z.object({ row: z.string() }).parse(req.params)
    const { tab, answer } = z.object({ tab: z.string(), answer: z.string() }).parse(req.body)
    const t = tabsOn(world, row).find((x) => x.id === tab)
    const got = world.records.get(row)
    if (!t?.draws || !got) throw new Refused('That tab is not on this row.', 'gone')
    const words = keepDefault(world, got, t.draws, answer, user.id)
    engine.events.emit('event', { type: 'lines', user: user.id })
    return { words }
  })
}
