// A boundary's sentence, in code's own words and with today's names: what differs from line to
// line (tables, fields, sites, addresses, the connection, the module, the agent) bold, the verbs
// and joins plain (rules.ts keeps the lines).
import { CHIEF, CHIEF_CARD } from './agents/index.ts'
import { bold, FORM, or, orBold, type Part, type Place, plain, VERB } from './boundary.ts'
import { type Db, one } from './db.ts'
import type { Shape } from './shape/index.ts'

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

  // The sentence in parts, with today's names: a renamed table or field says its new name.
  parts(s: Place): Part[] {
    const c = s.covers
    const module = s.module ? this.shape.module(s.module)?.name : null
    // a table named like its module is said once, as the module
    const tables = (c.tables ?? [])
      .map((t) => this.shape.table(t)?.name ?? 'a table removed since')
      .filter((t) => t !== module)
    const fields = (c.fields ?? []).map((f) => this.field(f)?.field.name ?? 'a field removed since')
    const form = FORM[s.side]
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
              : [plain(' anything')]
        return [plain(verb), ...to]
      }
      return [plain(verb)]
    })
    const through = c.through?.length ? [plain(' through '), ...orBold(c.through)] : []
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
    const forWhom = s.user ? [plain(' when it works for '), bold(this.personName(s.user))] : []
    const lead =
      s.side === 'never'
        ? [plain(' never ')]
        : s.side === 'ask'
          ? [plain(' asks you before ')]
          : [plain(' may ')]
    const tail = s.side === 'may' ? [plain(' without asking.')] : [plain('.')]
    const joined = (xs: Part[]) =>
      xs.reduce<Part[]>((out, p) => {
        const last = out.at(-1)
        if (last && last.bold === p.bold)
          out[out.length - 1] = { ...last, text: last.text + p.text }
        else out.push(p)
        return out
      }, [])
    return joined([
      ...who,
      ...lead,
      ...or(what),
      ...through,
      ...where,
      ...alone,
      ...forWhom,
      ...tail,
    ])
  }
}
