// A workflow's step that reads a form (docs/rules.md, W19): its agent goes through the form as the
// person and fills in what is known, only to learn what it asks. It needs no card, as nothing
// leaves by it: code lets it type only words that already stand on the row and its parts, only on
// the sites the row's links are on, and never lets it press what sends the form. What it filled in
// is therefore on the row for the person to see, and their yes at the step that asks is what sends.
import { type InForm, inForm, siteOf, wentFrom } from '@alpha/connector-sdk'
import { config } from '../config.ts'
import { sitesOf } from '../modules/runs/asks.ts'
import { one, parse } from '../world/db.ts'
import { taskOfTurn } from '../world/tasks/types.ts'
import type { World } from '../world/world.ts'
import { says } from './says.ts'

type Page = Parameters<typeof inForm>[0]
const plain = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()

// What a row and the rows that are part of it hold, as compared: its own words, never a sensitive
// field's.
export function heldBy(world: World, id: string): string {
  const got = world.records.get(id)
  if (!got) return ''
  const parts = world.shape.partsOf(got.table.id).flatMap(({ table, field }) => {
    const f = table.fields.find((x) => x.id === field)
    return world.records
      .list(table.id)
      .filter((r) => f && [r.values[f.slug]].flat().includes(id))
      .map((r) => ({ table, values: r.values }))
  })
  return plain(
    [{ table: got.table, values: got.record.values }, ...parts]
      .flatMap(({ table, values }) =>
        table.fields
          .filter((f) => f.kind !== 'relation' && !f.sensitive)
          .map((f) => values[f.slug])
          .filter((v) => v !== null && v !== undefined)
          .map((v) => (typeof v === 'object' ? JSON.stringify(v) : String(v))),
      )
      .join('\n'),
  )
}

// Text typed in parts: each of its lines stands in what was seen.
export const holds = (seen: string, text: string): boolean => {
  const lines = text.split('\n').map(plain).filter(Boolean)
  return lines.length > 0 && lines.every((l) => seen.includes(l))
}

// The row whose form a turn reads: its task is a step's that reads one.
export function fillingOf(world: World, turn: string | null | undefined): string | null {
  const task = taskOfTurn(turn)
  const run = task ? world.tasks.get(task)?.run : null
  const data = run
    ? one<{ data: string | null }>(world.db, 'SELECT data FROM runs WHERE id = ?', run)?.data
    : null
  const row = parse<{ reads_form?: string }>(data ?? '{}', {}).reads_form
  return row && world.records.get(row) ? row : null
}

// Whether pressing a button sends the form it is in. A site's own word for it says so, and so does
// the page where the button submits a form and does not only go on to the next part of it.
export function sends(f: InForm): boolean {
  if (!f.boxes || !f.words) return f.submits && f.boxes > 0
  const words = config.words()
  if (says(words.browse_sends_form, f.words)) return true
  if (f.within !== 'form') return false
  return (
    says(words.browse_ends_form, f.words) || (f.submits && !says(words.browse_goes_on, f.words))
  )
}

export const formAt = (page: Page, n: number | string): Promise<InForm> =>
  inForm(page, n).catch(() => ({ words: '', submits: false, within: 'page', boxes: 0 }))

// Whether the form was sent: what sent it has gone from the page a little after it was pressed.
export const went = (page: Page, words: string): Promise<boolean> =>
  wentFrom(page, words, config.limits().form_sent_ms)

export const NEVER_SENDS =
  'This step only reads the form, and that button sends it, so it is never pressed here. If every part of the form has been seen, say so on the row and end your turn: the person looks at the answers before anything is sent.'

// A page it cannot pass (a puzzle, a code, a sign-in) is said on the row and the next row goes on: a card
// asking the person onto the page would hold up every row after it.
export const NOBODY_ASKED =
  'This step only reads the form, so nobody is asked onto the page. Say on the row what stopped it and end your turn: the person decides there what to do about it.'

// Why a step of one that reads a form is not done; null lets it through with no card.
export async function refusesFilling(
  world: World,
  page: Page,
  row: string,
  input: Record<string, unknown>,
): Promise<string | null> {
  const table = world.records.get(row)?.table
  if (!table) return 'The row this form is for is not there any more: end your turn.'
  const n = typeof input.n === 'number' || typeof input.n === 'string' ? input.n : undefined
  if (input.action === 'click') {
    if (n === undefined)
      return 'In a form, click an element by its number, never by a place in the picture.'
    return sends(await formAt(page, n)) ? NEVER_SENDS : null
  }
  if (input.action === 'key')
    return /^(?:Enter|Space)$/.test(String(input.keys ?? ''))
      ? 'Enter can send a form. Click the choice, or the button that goes to the next part.'
      : 'Use type with the box’s number to fill it in, and click for anything else.'
  if (input.enter)
    return 'Enter can send a form. Type without it, then click the choice or the next button.'
  const host = new URL(page.url()).host
  const sites = sitesOf(world, table, row)
  if (!sites.some((s) => siteOf(s) === siteOf(host)))
    return `The form is on ${host}, which is not on the row. Put the address of the form in the row’s link to it first, so the person sees where it is, then fill it in.`
  if (input.action === 'type') {
    const text = String(input.text ?? '')
    return holds(heldBy(world, row), text)
      ? null
      : `“${text.slice(0, 120)}” is not on the row. Type only an answer the row already holds, word for word: write the form’s question and its answer as a part of the row first, or leave the answer empty for the person when it is not known.`
  }
  if (input.action === 'upload') {
    const f = world.files.findFile(String(input.file ?? ''))
    return f && world.rowFiles(row).some((x) => x.file.hash === f.hash)
      ? null
      : 'Only a file that is on the row goes in its form.'
  }
  return null
}
