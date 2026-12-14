// The person's yes at a workflow's step that asks (rules W17) is also their yes to what comes after it
// on the sites the row names (rules W18): they looked at what would go, so sending it asks them once
// and not twice. It holds for that row's work alone, only on the sites said on the card, and only for
// what the card and the row hold: text they did not see, a file that is not on the row, another
// site, or a button that cannot be taken back asks them as any step does. An Ask first or a Never of
// theirs holds over it.
import { readFileSync } from 'node:fs'
import { siteOf } from '@alpha/connector-sdk'
import { askedOf, SENT } from '../modules/runs/asks.ts'
import type { Card } from '../world/cards.ts'
import { one, parse } from '../world/db.ts'
import { taskOfTurn } from '../world/tasks/types.ts'
import type { World } from '../world/world.ts'
import { heldBy, holds } from './filling.ts'

export interface Approval {
  card: Card
  row: string
  sites: string[]
  seen: string // what they saw and what the row and its parts hold, as compared
}

const plain = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()

// The approval a turn works under: its task is a step's of a run that goes on from the person's yes.
export function approvalOf(world: World, turn: string | null | undefined): Approval | null {
  const task = taskOfTurn(turn)
  const run = task ? world.tasks.get(task)?.run : null
  if (!run) return null
  const parent = one<{ data: string | null }>(
    world.db,
    'SELECT p.data FROM runs r JOIN runs p ON p.id = r.parent WHERE r.id = ?',
    run,
  )
  const on = parse<{ on?: { card?: string; change?: string } }>(parent?.data ?? '{}', {}).on
  const card = on?.card && !on.change ? world.cards.get(on.card) : undefined
  const asked = card ? askedOf(card) : null
  if (!card || !asked || card.answer?.toLowerCase() !== asked.yes.toLowerCase()) return null
  if (!world.records.get(asked.row)) return null
  return {
    card,
    row: asked.row,
    sites: asked.sites ?? [],
    seen: `${plain(card.detail ?? '')}\n${heldBy(world, asked.row)}`,
  }
}

// Whether the approval covers a step: what is typed, chosen or given was theirs to see.
export function covers(
  world: World,
  a: Approval,
  step: { host: string; kind: 'act' | 'each' },
  input: Record<string, unknown>,
): boolean {
  if (step.kind !== 'act') return false
  if (!a.sites.some((s) => siteOf(s) === siteOf(step.host))) return false
  switch (input.action) {
    case 'type':
      return holds(a.seen, String(input.text ?? ''))
    case 'choose':
      return a.seen.includes(plain(String(input.option ?? '')))
    case 'upload': {
      const f = world.files.findFile(String(input.file ?? ''))
      return !!f && world.rowFiles(a.row).some((x) => x.file.hash === f.hash)
    }
    case 'click':
      return true
    case 'key':
      return /^(?:Enter|Space)$/.test(String(input.keys ?? ''))
    default:
      return false
  }
}

// The documents they looked at go with what is sent: the first press of the button that sends it is held
// back while one of them has not been given to the form in this piece of work, as a site may offer an
// older file of the same name. A form with no place for a file goes on the next press.
const given = new Map<string, Set<string>>() // by turn, the files given and the one told of once
export function giving(world: World, turn: string | null | undefined, file: unknown): void {
  const f = turn ? world.files.findFile(String(file ?? '')) : undefined
  if (turn && f) given.set(turn, (given.get(turn) ?? new Set()).add(f.hash))
}
export function notGiven(
  world: World,
  a: Approval,
  turn: string | null | undefined,
): string | null {
  const got = world.records.get(a.row)
  if (!turn || !got) return null
  const had = given.get(turn) ?? new Set()
  const kinds = (got.table.documents ?? []).filter((k) => a.card.detail?.includes(`**${k}**`))
  for (const kind of kinds) {
    const f = world.rowFiles(a.row).find((x) => x.kind?.toLowerCase() === kind.toLowerCase())?.file
    if (!f || had.has(f.hash) || had.has(`told:${f.hash}`)) continue
    given.set(turn, had.add(`told:${f.hash}`))
    return `This form has not been given ${f.name}, the ${kind} the person approved. A file of that name the site already holds may be an older one. Go back to where the form takes it and upload it, then send. Only if the form has no place for a file, press this again.`
  }
  return null
}

// The page as it was once what they approved was sent, kept on its row. Called only once the button
// that sends it has gone from the page: a form that came back with something missing was not sent.
export function keepSent(
  world: World,
  turn: string | null | undefined,
  did: { site: string },
  picture: string,
): void {
  const a = approvalOf(world, turn)
  if (!a) return
  const ctx = { actor: { kind: 'system' as const }, ...(turn ? { turn } : {}) }
  const { file } = world.files.take(
    readFileSync(world.files.path(picture)),
    `${SENT}${did.site}.jpg`,
    'image/jpeg',
    ctx,
  )
  world.placeFile(file.hash, a.row, null, ctx)
}
