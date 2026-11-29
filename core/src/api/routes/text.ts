// A module's rules as text and its settings as sentences, as a module's Setup shows them (step 3's
// plan, 28 Nov): the lines under the kit's headings, each with how Alpha read it and what it last
// found; a line kept as it is read (one code can't hold, Alpha judges on its own); a line deleted
// or made the person's own;
// a kit's newer wording beside a line the firm changed, taken or dismissed (step 4);
// a sentence with its values in place, one changed at once. Everyone signed in may change
// them for now (the rules doc, call 14).
import { z } from 'zod'
import { Refused } from '../../world/kinds.ts'
import { kitOf } from '../../world/kit-lines.ts'
import type { Table } from '../../world/shape/index.ts'
import {
  type Outcome,
  readLine,
  sentenceOf,
  sentenceParts,
  type TextLine,
  textSpecOf,
} from '../../world/text.ts'
import { settleOffer } from '../../world/text-kit.ts'
import type { Ctx } from '../ctx.ts'
import type { TextLineView, TextTableView } from '../types.ts'

const Line = z.object({
  key: z.string().nullable().optional(),
  under: z.string().min(1),
  words: z.string().trim().min(1).max(1_000),
})

export function registerText(ctx: Ctx): void {
  const { app, world, engine, asPerson, live } = ctx
  const runner = () => engine.hands?.runner ?? null

  const tableOf = (id: string): Table => {
    const t = world.shape.table(id)
    if (!t) throw new Refused('That table is not there.')
    return t
  }
  const specOf = (t: Table) => {
    const s = textSpecOf(t)
    if (!s) throw new Refused(`${t.name} is not written as text.`)
    return s
  }
  // what the measuring script last found of a line, from its row
  const foundOf = (t: Table, l: TextLine): string | null => {
    const s = specOf(t)
    const f = s.found ? t.fields.find((x) => x.name === s.found) : undefined
    const row = world.records.byKey(t.id, `text:${l.key}`)
    const v = f && row ? world.records.get(row)?.record.values[f.slug] : null
    return typeof v === 'string' && v ? v : null
  }
  const lineOut = (t: Table, l: TextLine): TextLineView => ({
    key: l.key,
    under: l.under,
    words: l.words,
    whose: l.whose,
    read: l.state === 'read',
    why: l.why,
    reading: !l.reading
      ? null
      : l.reading.test === specOf(t).judge
        ? 'Alpha judges this on its own, from each row’s own words'
        : `${l.reading.field}, ${l.reading.test.toLowerCase()} ${l.reading.value}`,
    found: foundOf(t, l),
    offered: l.offered,
    kit: l.kitWords !== null ? kitOf(world.db, { module: t.module.id, key: l.key }) : null,
  })
  const read = async (t: Table, under: string, words: string): Promise<Outcome> =>
    readLine(world, t, under, words, runner()?.ask ?? null)
  // A module's tables written as text or as a sentence, for its Setup.
  app.get('/api/modules/:id/texts', async (req): Promise<TextTableView[]> => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    return world.shape.tables(id).flatMap((t): TextTableView[] => {
      const s = textSpecOf(t)
      if (s)
        return [
          {
            id: t.id,
            name: t.name,
            about: t.about ?? null,
            kind: 'rules',
            judge: !!s.judge,
            headings: Object.keys(s.headings).map((under) => ({
              under,
              lines: world.text
                .list(t.id)
                .filter((l) => l.under === under)
                .map((l) => lineOut(t, l)),
            })),
            sentence: null,
          },
        ]
      const parts = sentenceOf(t) ? sentenceParts(world, t) : null
      return parts
        ? [
            {
              id: t.id,
              name: t.name,
              about: t.about ?? null,
              kind: 'settings',
              judge: false,
              headings: [],
              sentence: parts.map((p) => ({
                text: p.text ?? null,
                key: p.key ?? null,
                value: p.value === undefined ? null : (p.value as string | number | null),
              })),
            },
          ]
        : []
    })
  })

  // A line kept as it is read (unchanged words are never read twice: the line's own reading stands).
  app.post('/api/text/:table/keep', async (req): Promise<TextLineView> => {
    const t = tableOf(z.object({ table: z.string() }).parse(req.params).table)
    const b = Line.parse(req.body)
    const was = b.key ? world.text.get(b.key) : undefined
    // a line Alpha judges is fitted again, in case the model can hold it as a check now
    const out: Outcome =
      was && was.words === b.words.trim() && was.reading && was.reading.test !== specOf(t).judge
        ? { reading: was.reading }
        : await read(t, b.under, b.words)
    const l = world.text.save(
      world,
      t,
      { key: b.key ?? null, under: b.under, words: b.words },
      out,
      asPerson,
    )
    live()
    return lineOut(t, l)
  })

  // The kit's newer wording of a line the firm changed: taken (✓) in its place, or dismissed (✕).
  app.post('/api/text/:table/offered', async (req): Promise<TextLineView> => {
    const t = tableOf(z.object({ table: z.string() }).parse(req.params).table)
    const { key, take } = z.object({ key: z.string(), take: z.boolean() }).parse(req.body)
    const l = await settleOffer(world, t, specOf(t), key, take, runner()?.ask ?? null, asPerson)
    if (!l) throw new Refused('That line is not there.')
    live()
    return lineOut(t, l)
  })

  app.post('/api/text/:table/remove', async (req) => {
    tableOf(z.object({ table: z.string() }).parse(req.params).table)
    const { key } = z.object({ key: z.string() }).parse(req.body)
    world.text.remove(world, key, asPerson)
    live()
    return { ok: true }
  })

  app.post('/api/text/:table/yours', async (req) => {
    tableOf(z.object({ table: z.string() }).parse(req.params).table)
    const { key } = z.object({ key: z.string() }).parse(req.body)
    world.text.yours(key, asPerson)
    live()
    return { ok: true }
  })

  // A sentence's value, changed at once as the person's own.
  const Setting = z.object({ key: z.string(), value: z.union([z.number(), z.string()]) })
  const settingOf = (t: Table, key: string) => {
    const s = sentenceOf(t)
    const row = world.records.byKey(t.id, `setup:${key}`)
    if (!s || !row) throw new Refused(`${t.name} has no setting ${key}.`)
    return { s, row }
  }
  app.post('/api/text/:table/setting', async (req) => {
    const t = tableOf(z.object({ table: z.string() }).parse(req.params).table)
    const b = Setting.parse(req.body)
    const { s, row } = settingOf(t, b.key)
    world.records.change(
      t.id,
      [{ id: row, values: { [s.value]: b.value }, provenance: { kind: 'stated' } }],
      {
        ...asPerson,
        byHand: { words: `Set ${b.key} to ${b.value} in ${t.name}` },
      },
    )
    live()
    return { ok: true }
  })
}
