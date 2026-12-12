// What a boundary is and what it covers, as code matches it against a call (rules.ts keeps them;
// the rules doc, 27 Nov; step 1's plan, 28 Nov).
import type { Effect } from '@alpha/connector-sdk'

export const DOES = ['read', 'change', 'remove', 'send', 'reach', 'sign_in', 'export'] as const
export type Does = (typeof DOES)[number]

// The three sides, most careful first.
export const SIDES = ['never', 'ask', 'may'] as const
export type Side = (typeof SIDES)[number]

// What a boundary covers. Every part it names must match a call; what it leaves out matches any.
export interface Covers {
  does: Does[]
  through?: string[] // tools by name (change, gmail.send) or a connector (gmail)
  to?: { inside?: string[]; outside?: string[]; addresses?: string[] } // a send's recipients
  sites?: string[] // hosts, a site's own subdomains with it
  tables?: string[] // table ids
  fields?: string[] // field ids: a change that writes one of them
  onItsOwn?: boolean // only what Alpha does on its own: an automation's run, or the task it woke
  // a standing permission's own cover, with the automation it is for by name
  always?: { action: string; place: Record<string, string>; automation?: string | null }
}

// A boundary as Alpha's tool or a card proposes it, before it is kept. Its places: none is
// everyone; each one named narrows it, and all must hold.
export interface RuleSpec {
  side: Side
  module: string | null // a module, by id
  agent: string | null // an agent, by id (chief: the Chief of staff)
  user: string | null // one person's own: their asks only
  automation: string | null // one automation, by id
  covers: Covers
  said: string | null // the words it was asked in
  replaces?: string | null // the boundary it rewrites, by id, on its line
}

export type Place = Pick<RuleSpec, 'side' | 'module' | 'agent' | 'user' | 'automation' | 'covers'>

export interface Rule extends RuleSpec {
  id: string
  words: string // what code holds, in code's own words
  kind: 'approved' | 'inferred'
  source: { card?: string | null; lines?: number[] }
  madeBy: string
  madeAt: string
  uses: number
  lastUsedAt: string | null
  offAt: string | null // switched off, kept; switched on again clears it
  offBy: string | null
  kit: KitLine | null // a kit's own line, by the kit's module and the line's lasting key
}

// Where a kit's line came from: the module its kit made, and the line's key in its rules.yaml
// (an agent's lines keyed under its folder, agents/<key>:<line>).
export interface KitLine {
  module: string
  key: string
}

// What a call is, as the boundaries read it.
export interface CallFacts {
  effect: Effect | undefined // undeclared counts as leaving the world
  tool: string
  to: string[]
  site: string | null
  table: string | null
  fields: string[] // the fields a change writes, by id
  modules: string[] // the module it is in (rules K4); several only where the turn worked in several
  automation: string | null // the automation whose run it is, by id
  agent: string | null // who acts: an agent's id, chief for the Chief of staff
  user: string | null // the person it is for
  onItsOwn: boolean // made by an automation's run or the task it woke, not asked by the person
  own: boolean // the rows it writes or removes are the person's own
}

// A call's facts with nothing known beyond what is given.
export const callFacts = (
  f: Pick<CallFacts, 'effect' | 'tool'> & Partial<CallFacts>,
): CallFacts => ({
  to: [],
  site: null,
  table: null,
  fields: [],
  modules: [],
  automation: null,
  agent: null,
  user: null,
  onItsOwn: false,
  own: false,
  ...f,
})

// What a yes or a standing permission covers: the action (send_email, file_from_mail), the automation
// by name and its module when an automation asks, and the place (a kind of message; a sender, a row
// and a kind).
export interface Covered {
  action: string
  automation: string | null
  module: string | null
  place: Record<string, string>
}

// The card a boundary waits on: the person's Save makes it (the engine's answer, the desk's ask).
// Its answers by their meaning, never their place on the card, so no order turns a no into a Save.
export const SAVE_RULE = 'save_rule'
export const SAVE_ANSWERS = { yes: 'Save', no: 'Not now' } as const

// The yeses in a row that earn the offer of Always.
export const ALWAYS_AFTER = 3

// One key per thing covered, whatever order its place was written in.
export function keyOf(c: Covered): string {
  const place = Object.fromEntries(Object.entries(c.place).sort(([a], [b]) => a.localeCompare(b)))
  return JSON.stringify([c.action, c.automation, c.module, place])
}

// What a call does, in the boundaries' words. A file made from a conversation is an export,
// whatever it reads (its tool is export, or <connector>.export for the connection it reads).
export function doesOf(f: Pick<CallFacts, 'effect' | 'site' | 'tool'>): Does {
  if (f.tool === 'export' || f.tool.endsWith('.export')) return 'export'
  switch (f.effect) {
    case 'read':
      return 'read'
    case 'write':
      return 'change'
    case 'remove':
      return 'remove'
    case 'sign_in':
      return 'sign_in'
    default:
      return f.site ? 'reach' : 'send'
  }
}

const domainOf = (address: string) => address.trim().toLowerCase().split('@').pop() ?? ''
const within = (host: string, d: string) => host === d || host.endsWith(`.${d}`)

// Whether a boundary covers a call: every place and part it names matches.
// A send's recipients: a Never or an Ask first covers it when any one of them is one it names (a
// mixed send to the firm and outside is still outside), a May only when every one is.
export function covers(r: Place, f: CallFacts): boolean {
  const c = r.covers
  if (c.always) return false // a standing permission covers its own one thing (covering)
  if (r.module && !f.modules.includes(r.module)) return false
  if (r.agent && r.agent !== f.agent) return false
  if (r.user && r.user !== f.user) return false
  if (r.automation && r.automation !== f.automation) return false
  if (c.onItsOwn && !f.onItsOwn) return false
  const does = doesOf(f)
  if (!c.does.includes(does)) return false
  if (r.side === 'ask' && does === 'read') return false // Ask first never holds up a look
  if (c.through?.length && !c.through.some((t) => f.tool === t || f.tool.startsWith(`${t}.`)))
    return false
  if (c.tables?.length && !(f.table && c.tables.includes(f.table))) return false
  if (c.fields?.length && !f.fields.some((x) => c.fields?.includes(x))) return false
  if (c.sites?.length && !(f.site && c.sites.some((s) => within(f.site?.toLowerCase() ?? '', s))))
    return false
  const to = c.to
  if (to) {
    if (!f.to.length) return false
    const named = (address: string) => {
      const a = address.trim().toLowerCase()
      const d = domainOf(a)
      return (
        (!to.addresses?.length || to.addresses.includes(a)) &&
        (!to.inside?.length || to.inside.some((x) => within(d, x))) &&
        (!to.outside?.length || !to.outside.some((x) => within(d, x)))
      )
    }
    if (r.side === 'may' ? !f.to.every(named) : !f.to.some(named)) return false
  }
  return true
}

// Whether two boundaries are about the same thing, whatever each says of it: what is done, to whom,
// where and on what, in the same places. Two that name different tools are not; one that names none
// is about the other's. One person's own and everyone's are about the same thing.
export function sameThing(a: Place, b: Place): boolean {
  const set = (xs: string[] | undefined) => [...(xs ?? [])].sort().join('\n')
  const about = (p: Place) =>
    JSON.stringify([
      [p.module, p.agent, p.automation, !!p.covers.onItsOwn],
      [p.covers.does, p.covers.sites, p.covers.tables, p.covers.fields].map(set),
      [p.covers.to?.inside, p.covers.to?.outside, p.covers.to?.addresses].map(set),
    ])
  const [x, y] = [set(a.covers.through), set(b.covers.through)]
  const person = !a.user || !b.user || a.user === b.user
  return (
    !a.covers.always && !b.covers.always && person && (!x || !y || x === y) && about(a) === about(b)
  )
}

// Each verb as each side says it: never sends, asks you before sending, may send.
export const VERB: Record<Does, { base: string; s: string; ing: string }> = {
  read: { base: 'read', s: 'reads', ing: 'reading' },
  change: { base: 'change', s: 'changes', ing: 'changing' },
  remove: { base: 'delete', s: 'deletes', ing: 'deleting' },
  send: { base: 'send', s: 'sends', ing: 'sending' },
  reach: { base: 'open', s: 'opens', ing: 'opening' },
  sign_in: { base: 'sign in', s: 'signs in', ing: 'signing in' },
  export: { base: 'export', s: 'exports', ing: 'exporting' },
}
export const FORM: Record<Side, 's' | 'ing' | 'base'> = { never: 's', ask: 'ing', may: 'base' }

// A boundary's sentence in parts: what differs from line to line (tables, fields, sites,
// addresses, the connection, the module, the agent) bold, the verbs and joins plain.
export type Part = { text: string; bold: boolean }
export const plain = (text: string): Part => ({ text, bold: false })
export const bold = (text: string): Part => ({ text, bold: true })

// a, b or c, with each of them bold or plain
export const or = (xs: Part[][]): Part[] =>
  xs.flatMap((x, i) => [...(i === 0 ? [] : [plain(i === xs.length - 1 ? ' or ' : ', ')]), ...x])
export const orBold = (xs: string[]) => or(xs.map((x) => [bold(x)]))
