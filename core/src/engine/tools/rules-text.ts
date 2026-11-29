// A rule of a module asked for in the chat (step 3's plan, 28 Nov, call 9): the line is read as
// the window reads it and put on a card saying how; only the person's Keep keeps it
// (world/text.ts keepFromCard).
import { Refused } from '../../world/kinds.ts'
import type { Module } from '../../world/shape/index.ts'
import { readLine, TEXT_LINE, textSpecOf } from '../../world/text.ts'
import type { Tooling } from './common.ts'

export async function proposeLine(
  t: Tooling,
  module: Module | undefined,
  a: {
    table?: string | undefined
    under?: string | undefined
    words?: string | undefined
    replaces?: string | undefined
  },
): Promise<string> {
  const { world, here, hands } = t
  if (!module) throw new Refused('A module rule names its module.')
  const tables = world.shape.tables(module.id).filter((x) => textSpecOf(x))
  const table = a.table
    ? tables.find((x) => x.name.toLowerCase() === a.table?.toLowerCase())
    : tables.length === 1
      ? tables[0]
      : undefined
  if (!table)
    throw new Refused(
      tables.length
        ? `Name the table: ${module.name}'s rules are written in ${tables.map((x) => x.name).join(', ')}.`
        : `${module.name} has no rules written as text; keep it in the module's notes, or ask to make one.`,
    )
  const spec = textSpecOf(table)
  if (!spec) throw new Refused(`${table.name} is not written as text.`)
  const heads = Object.keys(spec.headings)
  const under = a.under ? heads.find((h) => h.toLowerCase() === a.under?.toLowerCase()) : heads[0]
  if (!under) throw new Refused(`${table.name}'s headings are ${heads.join(', ')}.`)
  const words = a.words?.trim()
  if (!words) throw new Refused('A module rule needs its words.')
  const was = a.replaces ? world.text.get(a.replaces) : undefined
  if (a.replaces && was?.table !== table.id) throw new Refused('The line it changes is not there.')
  const out = await readLine(
    world,
    table,
    under,
    words,
    hands?.runner.ask ?? null,
    was?.key ?? null,
  )
  const detail = !out.reading
    ? `Alpha can't hold it as a check: ${out.why}`
    : out.reading.test === spec.judge
      ? 'Alpha judges this on its own, from each row’s own words.'
      : `Alpha reads it as: ${out.reading.field}, ${out.reading.test.toLowerCase()} ${out.reading.value}.`
  const card = world.cards.open({
    kind: 'question',
    words: `${was ? 'Change' : 'Add'} to ${owned(module.name)} ${table.name}, under “${under}”: “${words}”?`,
    detail,
    options: ['Keep', 'Not now'],
    call: {
      tool: TEXT_LINE,
      input: { table: table.id, key: was?.key ?? null, under, words, out },
    },
    actor: t.ctx().actor,
    user: here.current.user.id,
    turn: here.current.turn,
    module: module.id,
  })
  return `Asked on a card (${card.id}): ${detail.replace(/\n+/g, ' ')} Only their Keep keeps it; the answer comes as a message.`
}

// A name as its owner: Bids' Criteria, Leads's never.
const owned = (name: string) => (name.endsWith('s') ? `${name}'` : `${name}'s`)
