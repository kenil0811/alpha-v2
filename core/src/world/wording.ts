// A boundary's sentence, in code's own words and with today's names: what differs from line to
// line (tables, fields, sites, addresses, the connection, the module, the agent) bold, the verbs
// and joins plain (rules.ts keeps the lines).
import { config } from '../config.ts'
import { CHIEF, CHIEF_CARD } from './agents/index.ts'
import {
  bold,
  type Covers,
  FORM,
  or,
  orBold,
  type Part,
  type Place,
  plain,
  VERB,
} from './boundary.ts'
import { type Db, one } from './db.ts'
import type { Shape } from './shape/index.ts'

// A connector or a tool as the person knows it: Gmail, LinkedIn, the browser.
export function appName(name: string): string {
  if (name === 'browse') return 'the browser'
  const known = config.apps().apps.find((a) => a.name.toLowerCase() === name.toLowerCase())
  return known?.name ?? name.charAt(0).toUpperCase() + name.slice(1)
}
const throughName = (t: string) => {
  const [app = t, tool] = t.split('.')
  return tool ? `${appName(app)}’s ${tool}` : appName(app)
}

// Whether a boundary is on email alone: whichever mailbox sends, it is said as email, never by the
// tools that send it.
const onEmail = (c: Covers) =>
  c.does.every((d) => d === 'send') &&
  !!c.through?.length &&
  c.through.every((t) => t.endsWith('.send'))

// Parts next to each other of one weight, as one.
const joined = (xs: Part[]) =>
  xs.reduce<Part[]>((out, p) => {
    const last = out.at(-1)
    if (last && last.bold === p.bold) out[out.length - 1] = { ...last, text: last.text + p.text }
    else out.push(p)
    return out
  }, [])

export class Wording {
  private db: Db
  private shape: Shape

  constructor(db: Db, shape: Shape) {
    this.db = db
    this.shape = shape
  }

  // A boundary in code's own words: what it holds, never what the model said it holds.
  describe(s: Place): string {
    return this.parts(s)
      .map((p) => p.text)
      .join('')
  }

  agentName(id: string): string {
    if (id === CHIEF) return CHIEF_CARD.name
    return one<{ name: string }>(this.db, 'SELECT name FROM agents WHERE id = ?', id)?.name ?? id
  }

  automationName(id: string): string {
    return (
      one<{ name: string }>(this.db, 'SELECT name FROM automations WHERE id = ?', id)?.name ??
      'an automation removed since'
    )
  }

  personName(id: string): string {
    return one<{ name: string }>(this.db, 'SELECT name FROM users WHERE id = ?', id)?.name ?? id
  }

  // A field by its id, with its table.
  field(id: string) {
    for (const t of this.shape.tables()) {
      const f = t.fields.find((x) => x.id === id)
      if (f) return { table: t, field: f }
    }
    return undefined
  }

  // What it is about and nothing else, for a list whose heading says whether Alpha asks first:
  // "Send email to sam@example.com", "Delete rows in Invoices".
  act(s: Place): Part[] {
    const [first, ...rest] = joined(this.what(s, 'base'))
    if (!first) return []
    return [{ ...first, text: first.text.charAt(0).toUpperCase() + first.text.slice(1) }, ...rest]
  }

  private what(s: Place, form: 's' | 'ing' | 'base'): Part[] {
    const c = s.covers
    const email = onEmail(c)
    const module = s.module ? this.shape.module(s.module)?.name : null
    // a table named like its module is said once, as the module
    const tables = (c.tables ?? [])
      .map((t) => this.shape.table(t)?.name ?? 'a table removed since')
      .filter((t) => t !== module)
    const fields = (c.fields ?? []).map((f) => this.field(f)?.field.name ?? 'a field removed since')
    const what = c.does.map((d): Part[] => {
      const verb = VERB[d][form]
      const inTables = tables.length ? [plain(' in '), ...orBold(tables)] : []
      if (d === 'change' && fields.length)
        return [plain(`${verb} `), ...orBold(fields), ...inTables]
      if ((d === 'read' || d === 'change' || d === 'remove') && tables.length)
        return [plain(`${verb} rows`), ...inTables]
      if (d === 'export') return [plain(`${verb} files`)]
      if (d === 'reach')
        return c.sites?.length ? [plain(`${verb} `), ...orBold(c.sites)] : [plain(`${verb} sites`)]
      if (d === 'send') {
        const to = c.to?.addresses?.length
          ? [plain(' to '), ...orBold(c.to.addresses)]
          : c.to?.outside?.length
            ? [plain(' to an address outside '), ...orBold(c.to.outside)]
            : c.to?.inside?.length
              ? [plain(' to addresses at '), ...orBold(c.to.inside)]
              : [plain(email ? '' : ' anything')]
        return [plain(email ? `${verb} email` : verb), ...to]
      }
      return [plain(verb)]
    })
    const through =
      c.through?.length && !email
        ? [plain(' through '), ...orBold([...new Set(c.through.map(throughName))])]
        : []
    return [...or(what), ...through]
  }

  // The sentence in parts, with today's names: a renamed table or field says its new name.
  parts(s: Place): Part[] {
    const c = s.covers
    const module = s.module ? this.shape.module(s.module)?.name : null
    const placed = !!(s.agent || s.automation || s.user)
    const where = module
      ? [plain(' in '), bold(module)]
      : placed
        ? []
        : [plain(', anywhere in Alpha')]
    const who: Part[] = s.agent
      ? [
          bold(this.agentName(s.agent)),
          ...(s.automation
            ? [plain(', in '), bold(this.automationName(s.automation)), plain(',')]
            : []),
        ]
      : s.automation
        ? [bold(this.automationName(s.automation))]
        : [plain('Alpha')]
    const alone = c.onItsOwn ? [plain(' on its own')] : []
    const forWhom = s.user ? [plain(' for '), bold(this.personName(s.user))] : []
    const lead =
      s.side === 'never'
        ? [plain(' never ')]
        : s.side === 'ask'
          ? [plain(' asks you before ')]
          : [plain(' may ')]
    const tail = s.side === 'may' ? [plain(' without asking.')] : [plain('.')]
    return joined([
      ...who,
      ...lead,
      ...this.what(s, FORM[s.side]),
      ...where,
      ...alone,
      ...forWhom,
      ...tail,
    ])
  }
}
