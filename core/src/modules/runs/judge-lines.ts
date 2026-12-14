// Alpha judges a module's judged lines itself (29 Nov, Kenil: "alpha should judge if no agent is"):
// a rules line no check in code can hold is judged on each row of the table it measures, just before
// the module's script runs, unless its kit names one of its agents to judge it (judged_by). Only
// what changed is judged: a row new or changed since its verdict (what a script worked out on it
// left out, so its own run never asks again), or a line new or changed. A row already failing a
// check of code's under the same heading is decided, so it is not sent. Rows go to the model packed
// by size, as many as one call's token budget takes (config/limits.yaml), never by a count. Each
// verdict is kept with a short why, for the script to read (alpha.rows.judged).
import { config } from '../../config.ts'
import type { Ask } from '../../files/reading.ts'
import { all, now, run } from '../../world/db.ts'
import { append } from '../../world/journal.ts'
import type { RecordOut } from '../../world/records/types.ts'
import type { Table, WriteCtx } from '../../world/shape/index.ts'
import { amountOf, type Reading, type TextLine, textSpecOf } from '../../world/text.ts'
import type { World } from '../../world/world.ts'
import { rowHash, sha } from '../kits/read.ts'

export type Verdict = 'yes' | 'no' | 'unknown'

const SCHEMA = {
  type: 'object',
  properties: {
    verdicts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          row: { type: 'string' },
          line: { type: 'string' },
          verdict: { type: 'string', enum: ['yes', 'no', 'unknown'] },
          why: { type: 'string' },
        },
        required: ['row', 'line', 'verdict'],
      },
    },
  },
  required: ['verdicts'],
} as const

const lower = (s: unknown) =>
  String(s ?? '')
    .trim()
    .toLowerCase()
const num = (v: unknown) => {
  const x = v && typeof v === 'object' && 'amount' in v ? (v as { amount: unknown }).amount : v
  return Number(String(amountOf(String(x ?? '')) ?? x).replace(/[^0-9.-]/g, ''))
}
const listOf = (v: string) =>
  v
    .split(/,|\bor\b|\band\b/i)
    .map((x) => lower(x))
    .filter(Boolean)

// Whether a row meets a check code holds: true, false, or null when its field says nothing.
export function holds(r: Reading, row: RecordOut, measured: Table): boolean | null {
  const f = measured.fields.find((x) => lower(x.name) === lower(r.field))
  const v = f ? row.values[f.slug] : undefined
  if (!f || v === undefined || v === null || v === '') return null
  switch (r.test) {
    case 'At most':
      return num(v) <= num(r.value)
    case 'At least':
      return num(v) >= num(r.value)
    case 'Is one of':
      return listOf(r.value).includes(lower(v))
    case 'Is not one of':
      return !listOf(r.value).includes(lower(v))
    case 'Mentions':
      return lower(v).includes(lower(r.value))
    case 'Does not mention':
      return !lower(v).includes(lower(r.value))
    default:
      return null
  }
}

// A row as the model reads it, and as its fingerprint is taken: its own fields, never what a script
// worked out on it.
function ownValues(row: RecordOut, t: Table): [string, unknown][] {
  return t.fields
    .filter((f) => row.provenance[f.slug]?.kind !== 'computed')
    .map((f): [string, unknown] => [f.name, row.values[f.slug]])
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
}
// A value as the model reads it: a relation by the names of the rows it links to, never their ids.
function shown(world: World, t: Table, name: string, v: unknown): string {
  if (t.fields.find((f) => f.name === name)?.kind !== 'relation') return words(v)
  return (Array.isArray(v) ? v : [v])
    .map((id) => {
      const r = world.records.get(String(id))
      return r ? world.rowName(r.table, r.record.values) || 'a row' : null
    })
    .filter(Boolean)
    .join(', ')
}
const words = (v: unknown) =>
  v && typeof v === 'object' && 'amount' in v
    ? `${(v as { amount: unknown }).amount} ${(v as { currency?: unknown }).currency ?? ''}`.trim()
    : Array.isArray(v)
      ? v.join(', ')
      : String(v)

export interface Pending {
  row: RecordOut
  lines: Pick<TextLine, 'key' | 'words'>[]
  hash: string
  text: string
}

// A row as it is judged: its fingerprint, and its words for the model.
export function asJudged(world: World, t: Table, row: RecordOut): { hash: string; text: string } {
  const own = ownValues(row, t)
  return {
    hash: rowHash(Object.fromEntries(own)),
    text: own.map(([n, v]) => `${n}: ${shown(world, t, n, v)}`).join('; '),
  }
}

// Every judged line of a module's tables, judged where it has to be; what was asked, in numbers.
export async function judgeLines(
  world: World,
  moduleId: string,
  ask: Ask,
  ctx: WriteCtx,
): Promise<{ rows: number; calls: number }> {
  const out = { rows: 0, calls: 0 }
  for (const t of world.shape.tables(moduleId)) {
    const spec = textSpecOf(t)
    if (!spec?.judge || !spec.measures || spec.judged_by) continue
    const measured = world.shape.ownTable(moduleId, spec.measures)
    const lines = world.text.list(t.id)
    const judged = lines.filter((l) => l.reading?.test === spec.judge)
    if (!measured || !judged.length) continue
    const kept = new Map(
      all<{ line_key: string; record_id: string; row_hash: string; line_hash: string }>(
        world.db,
        `SELECT line_key, record_id, row_hash, line_hash FROM text_judgements
         WHERE line_key IN (${judged.map(() => '?').join(', ')})`,
        ...judged.map((l) => l.key),
      ).map((k) => [`${k.line_key} ${k.record_id}`, k]),
    )
    const pending: Pending[] = []
    for (const row of world.records.list(measured.id)) {
      const { hash, text } = asJudged(world, measured, row)
      const todo = judged.filter((l) => {
        // decided already: it fails a check code holds, under the line's own heading; where the lines
        // rank the rows, one that only counts decides nothing (fit.ts)
        const decides = spec.ranks?.drops ?? l.under
        const failed = lines.some(
          (c) =>
            c.under === decides &&
            c.reading &&
            c.reading.test !== spec.judge &&
            holds(c.reading, row, measured) === false,
        )
        const k = kept.get(`${l.key} ${row.id}`)
        return !failed && !(k && k.row_hash === hash && k.line_hash === sha(l.words))
      })
      if (todo.length)
        pending.push({
          row,
          lines: todo,
          hash,
          text,
        })
    }
    // packed by size: as many rows as one call's budget takes, about four characters a token
    const budget = config.limits().judging_tokens * 4
    let batch: Pending[] = []
    let size = 0
    const send = async () => {
      if (!batch.length) return
      await judgeBatch(world, measured, batch, ask)
      out.rows += batch.length
      out.calls++
      batch = []
      size = 0
    }
    for (const p of pending) {
      if (size + p.text.length > budget) await send()
      batch.push(p)
      size += p.text.length
    }
    await send()
  }
  if (out.calls)
    append(world.db, {
      actor: ctx.actor,
      kind: 'lines_judged',
      words: `Judged ${out.rows} row${out.rows === 1 ? '' : 's'} against the lines Alpha judges, in ${out.calls} call${out.calls === 1 ? '' : 's'}.`,
      data: { module: moduleId, ...out },
      user: ctx.user ?? null,
      run: ctx.run ?? null,
      module: moduleId,
    })
  return out
}

// One call: the rows and the lines each needs, answered as verdicts; code keeps only the pairs it
// asked about (a wall), each with its why.
export async function judgeBatch(world: World, measured: Table, batch: Pending[], ask: Ask) {
  const lines = [...new Map(batch.flatMap((p) => p.lines).map((l) => [l.key, l])).values()]
  const id = new Map(lines.map((l, i) => [`L${i + 1}`, l]))
  // rows by their place in the call, never their ids, so the same rows ask the same question
  const rowAt = new Map(batch.map((p, i) => [`R${i + 1}`, p]))
  const prompt = [
    `Lines (id: the person's words):\n${[...id].map(([k, l]) => `- ${k}: ${l.words}`).join('\n')}`,
    `Rows of ${measured.name} (id: fields), each with the lines it is to be judged against:\n${batch
      .map(
        (p, i) =>
          `- R${i + 1}: ${p.text}\n  judge against: ${[...id]
            .filter(([, l]) => p.lines.includes(l))
            .map(([k]) => k)
            .join(', ')}`,
      )
      .join('\n')}`,
  ].join('\n\n')
  const a = (await ask(prompt, SCHEMA as never)).answer as {
    verdicts?: { row?: string; line?: string; verdict?: string; why?: string }[]
  }
  const at = now()
  for (const v of a?.verdicts ?? []) {
    const p = v.row ? rowAt.get(v.row) : undefined
    const l = v.line ? id.get(v.line) : undefined
    if (!p || !l || !p.lines.includes(l)) continue // never a pair it was not asked
    const verdict: Verdict = v.verdict === 'yes' || v.verdict === 'no' ? v.verdict : 'unknown'
    run(
      world.db,
      `INSERT INTO text_judgements (line_key, record_id, verdict, why, row_hash, line_hash, judged_at)
       VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (line_key, record_id) DO UPDATE SET
         verdict = excluded.verdict, why = excluded.why, row_hash = excluded.row_hash,
         line_hash = excluded.line_hash, judged_at = excluded.judged_at`,
      l.key,
      p.row.id,
      verdict,
      v.why?.trim().slice(0, 200) || null,
      p.hash,
      sha(l.words),
      at,
    )
  }
}

// A verdict, as a script reads it: by the line's row (or the line's own key) and the row judged.
export function verdictOf(
  world: World,
  line: string,
  row: string,
): { verdict: 'yes' | 'no' | null; why: string | null } {
  const got = world.records.get(line)
  const item = got ? world.records.itemKeys(got.table.id).get(line) : null
  const key = item?.startsWith('text:') ? item.slice(5) : line
  const found = all<{ verdict: Verdict; why: string | null }>(
    world.db,
    'SELECT verdict, why FROM text_judgements WHERE line_key = ? AND record_id = ?',
    key,
    row,
  )[0]
  return {
    verdict: found?.verdict === 'yes' || found?.verdict === 'no' ? found.verdict : null,
    why: found?.why ?? null,
  }
}
