// Boundaries: one store of what Alpha never does, asks the person before, or may do without
// asking (the rules doc, 27 Nov; step 1's plan, 28 Nov). Each is approved by the person or noticed
// by Alpha; each holds for everyone, or only where it names a place: a module, an agent, one
// person's asks, one schedule. It covers a call in parts code matches: what it does (read, change,
// remove, send, reach a site, sign in), through which tool, to which addresses, which sites,
// tables and fields, and whether Alpha does it on its own. Only the person makes one approved (a
// wall). The gates read every switched-on line covering a call before it runs (gates.ts), and the
// most careful wins: Never, then Ask first, then May. A line switched off is kept, and can be
// switched on again. Standing permissions are approved May lines that cover exactly one
// schedule's one kind of thing: one is granted only on a card that offered Always, and a card
// offers Always only after three unchanged yeses in a row for exactly that.
import { CHIEF, CHIEF_CARD } from './agents/index.ts'
import {
  ALWAYS_AFTER,
  bold,
  type CallFacts,
  type Covered,
  type Covers,
  covers,
  DOES,
  type Does,
  FORM,
  keyOf,
  or,
  orBold,
  type Part,
  type Place,
  plain,
  type Rule,
  type RuleSpec,
  SIDES,
  type Side,
  VERB,
} from './boundary.ts'
import { all, type Db, json, newId, now, one, parse, run, tx } from './db.ts'
import { append } from './journal.ts'
import { Refused } from './kinds.ts'
import type { Shape, WriteCtx } from './shape/index.ts'

export * from './boundary.ts'

interface RuleRow {
  id: string
  words: string
  said: string | null
  side: Side
  kind: 'approved' | 'inferred'
  module_id: string | null
  agent: string | null
  user_id: string | null
  schedule_id: string | null
  covers: string
  source: string
  made_by: string
  made_at: string
  uses: number
  last_used_at: string | null
  off_at: string | null
  off_by: string | null
}

const toRule = (r: RuleRow): Rule => ({
  id: r.id,
  words: r.words,
  said: r.said,
  side: r.side,
  kind: r.kind,
  module: r.module_id,
  agent: r.agent,
  user: r.user_id,
  schedule: r.schedule_id,
  covers: parse<Covers>(r.covers, { does: [] }),
  source: parse(r.source, {}),
  madeBy: r.made_by,
  madeAt: r.made_at,
  uses: r.uses,
  lastUsedAt: r.last_used_at,
  offAt: r.off_at,
  offBy: r.off_by,
})

const coveredOf = (r: Rule): Covered | null =>
  r.covers.always
    ? {
        action: r.covers.always.action,
        schedule: r.covers.always.schedule ?? null,
        module: r.module,
        place: r.covers.always.place,
      }
    : null

export class Rules {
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

  private agentName(id: string): string {
    if (id === CHIEF) return CHIEF_CARD.name
    return one<{ name: string }>(this.db, 'SELECT name FROM agents WHERE id = ?', id)?.name ?? id
  }

  private scheduleName(id: string): string {
    return (
      one<{ name: string }>(this.db, 'SELECT name FROM schedules WHERE id = ?', id)?.name ??
      'a schedule removed since'
    )
  }

  private personName(id: string): string {
    return one<{ name: string }>(this.db, 'SELECT name FROM users WHERE id = ?', id)?.name ?? id
  }

  // A field by its id, with its table.
  private field(id: string) {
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
    const placed = !!(s.agent || s.schedule || s.user)
    const where = module
      ? [plain(' in '), bold(module)]
      : placed
        ? []
        : [plain(', anywhere in Alpha')]
    const who: Part[] = s.agent
      ? [
          bold(this.agentName(s.agent)),
          ...(s.schedule ? [plain(', in '), bold(this.scheduleName(s.schedule)), plain(',')] : []),
        ]
      : s.schedule
        ? [bold(this.scheduleName(s.schedule))]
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

  // A boundary as proposed, checked: something code can match, in places that are there.
  check(s: RuleSpec): RuleSpec {
    if (!(SIDES as readonly string[]).includes(s.side))
      throw new Refused('A boundary is Never, Ask first or May.')
    let does = [...new Set(s.covers.does)].filter((d) => (DOES as readonly string[]).includes(d))
    // Ask first covers what changes or leaves: a look never waits on a card
    if (s.side === 'ask') does = does.filter((d) => d !== 'read')
    if (!does.length)
      throw new Refused(
        s.side === 'ask' && s.covers.does.includes('read')
          ? 'Ask first covers what changes or leaves (change, remove, send, open a site, sign in), never a plain read: a read asking first would put a card on every look.'
          : 'A boundary says what Alpha does: read, change, remove, send, reach a site or sign in. Words that say none of these are not a boundary; keep them in the module’s notes.',
      )
    if (s.module && !this.shape.module(s.module)) throw new Refused('That module is not there.')
    if (s.agent && s.agent !== CHIEF && !one(this.db, 'SELECT 1 FROM agents WHERE id = ?', s.agent))
      throw new Refused('That agent is not there.')
    if (s.user && !one(this.db, 'SELECT 1 FROM users WHERE id = ?', s.user))
      throw new Refused('That person is not here.')
    if (s.schedule && !one(this.db, 'SELECT 1 FROM schedules WHERE id = ?', s.schedule))
      throw new Refused('That schedule is not there.')
    for (const t of s.covers.tables ?? [])
      if (!this.shape.table(t)) throw new Refused('That table is not there.')
    const low = (xs: string[] | undefined): string[] =>
      (xs ?? []).map((x) => x.trim().toLowerCase()).filter(Boolean)
    const out: Covers = { does: does as Does[] }
    const through = low(s.covers.through)
    if (through.length) out.through = through
    const sites = low(s.covers.sites)
    if (sites.length) out.sites = sites
    const tables = new Set(s.covers.tables ?? [])
    if (s.covers.fields?.length) {
      if (!does.includes('change'))
        throw new Refused('Fields narrow a change: a boundary on fields says change.')
      for (const f of s.covers.fields) {
        const at = this.field(f)
        if (!at) throw new Refused('That field is not there.')
        tables.add(at.table.id) // a field's table goes with it
      }
      out.fields = [...new Set(s.covers.fields)]
    }
    if (tables.size) out.tables = [...tables]
    if (s.covers.onItsOwn) out.onItsOwn = true
    const to: NonNullable<Covers['to']> = {}
    for (const k of ['inside', 'outside', 'addresses'] as const) {
      const xs = low(s.covers.to?.[k]).map((x) => (k === 'addresses' ? x : x.replace(/^\*?@/, '')))
      // a whole address, or a domain: never a pattern code would read as a name
      for (const x of xs)
        if (/[*\s]/.test(x) || (k === 'addresses') !== x.includes('@') || !x.includes('.'))
          throw new Refused(
            k === 'addresses'
              ? `${x} is not one whole address; for everyone at a domain give the domain in to_inside.`
              : `${x} is not a domain (example.com).`,
          )
      if (xs.length) to[k] = xs
    }
    if (Object.keys(to).length) out.to = to
    return {
      side: s.side,
      module: s.module ?? null,
      agent: s.agent ?? null,
      user: s.user ?? null,
      schedule: s.schedule ?? null,
      covers: out,
      said: s.said ?? null,
    }
  }

  // Every line, switched-on ones first, newest first; or those of a module (and of everyone).
  list(module?: string): Rule[] {
    return all<RuleRow>(
      this.db,
      `SELECT * FROM rules ${module ? 'WHERE module_id = ? OR module_id IS NULL' : ''}
       ORDER BY off_at IS NOT NULL, made_at DESC`,
      ...(module ? [module] : []),
    ).map(toRule)
  }

  get(id: string): Rule | undefined {
    const r = one<RuleRow>(this.db, 'SELECT * FROM rules WHERE id = ?', id)
    return r ? toRule(r) : undefined
  }

  private on(): Rule[] {
    return all<RuleRow>(this.db, 'SELECT * FROM rules WHERE off_at IS NULL ORDER BY made_at').map(
      toRule,
    )
  }

  // The switched-on lines covering a call, wherever each is set: the person's Never, Ask first and
  // May, and what Alpha noticed. The gates let the most careful win (gates.ts, rules K1).
  judge(f: CallFacts): { never?: Rule; ask?: Rule; may?: Rule; noticed?: Rule } {
    const hit = this.on().filter((r) => covers(r, f))
    const out: { never?: Rule; ask?: Rule; may?: Rule; noticed?: Rule } = {}
    for (const side of SIDES) {
      const r = hit.find((x) => x.kind === 'approved' && x.side === side)
      if (r) out[side] = r
    }
    const noticed =
      hit.find((r) => r.kind === 'inferred' && r.side !== 'may') ??
      hit.find((r) => r.kind === 'inferred')
    if (noticed) out.noticed = noticed
    return out
  }

  // The approved lines that hold for a person's turns, grouped for the model: everyone's, each
  // module's, each agent's and schedule's own, and this person's own.
  inForce(where: { user?: string | null } = {}): {
    everyone: string[]
    modules: { module: string; lines: string[] }[]
    agents: { agent: string; lines: string[] }[]
    mine: string[]
  } {
    const lines = this.on().filter(
      (r) =>
        r.kind === 'approved' && !r.covers.always && (!r.user || r.user === (where.user ?? null)),
    )
    const modules = new Map<string, string[]>()
    const agents = new Map<string, string[]>()
    const out = { everyone: [] as string[], mine: [] as string[] }
    const add = (to: Map<string, string[]>, k: string, words: string) =>
      to.set(k, [...(to.get(k) ?? []), words])
    for (const r of lines) {
      const words = this.describe(r)
      if (r.user) out.mine.push(words)
      else if (r.agent) add(agents, this.agentName(r.agent), words)
      else if (r.schedule) add(agents, this.scheduleName(r.schedule), words)
      else if (r.module) {
        const name = this.shape.module(r.module)?.name
        if (name) add(modules, name, words)
      } else out.everyone.push(words)
    }
    return {
      ...out,
      modules: [...modules].map(([module, l]) => ({ module, lines: l })),
      agents: [...agents].map(([agent, l]) => ({ agent, lines: l })),
    }
  }

  private insert(
    s: RuleSpec,
    kind: Rule['kind'],
    words: string,
    source: Rule['source'],
    ctx: WriteCtx,
  ): Rule {
    const id = newId('rule')
    run(
      this.db,
      `INSERT INTO rules (id, words, said, side, kind, module_id, agent, user_id, schedule_id, covers,
         source, made_by, made_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      words,
      s.said,
      s.side,
      kind,
      s.module,
      s.agent,
      s.user,
      s.schedule,
      json(s.covers),
      json(source),
      `${ctx.actor.kind}${ctx.actor.id ? `:${ctx.actor.id}` : ''}`,
      now(),
    )
    return this.get(id) as Rule
  }

  // A boundary the person saved on its card: approved. Only the person (a wall).
  save(spec: RuleSpec, ctx: WriteCtx & { card?: string | null }): Rule {
    if (ctx.actor.kind !== 'person') throw new Refused('Only the person makes a boundary.')
    return tx(this.db, () => {
      const s = this.check(spec)
      const r = this.insert(s, 'approved', this.describe(s), { card: ctx.card ?? null }, ctx)
      append(this.db, {
        actor: ctx.actor,
        kind: 'rule_saved',
        words: `Made a boundary: ${r.words}`,
        data: { rule: r.id },
        user: ctx.user ?? null,
        card: ctx.card ?? null,
        module: r.module,
      })
      return r
    })
  }

  // A boundary Alpha noticed the person keeps to, from these lines: inferred, never approved.
  infer(spec: RuleSpec, lines: number[], ctx: WriteCtx): Rule {
    return tx(this.db, () => {
      const s = this.check(spec)
      const r = this.insert(s, 'inferred', this.describe(s), { lines }, ctx)
      append(this.db, {
        actor: ctx.actor,
        kind: 'rule_noticed',
        words: `Noticed a boundary you keep to: ${r.words}`,
        data: { rule: r.id, lines },
        user: ctx.user ?? null,
        turn: ctx.turn ?? null,
        run: ctx.run ?? null,
        module: r.module,
      })
      return r
    })
  }

  // What Alpha noticed, made the person's own boundary on their word.
  approve(id: string, ctx: WriteCtx): Rule {
    if (ctx.actor.kind !== 'person') throw new Refused('Only the person makes a boundary.')
    return tx(this.db, () => {
      const r = this.get(id)
      if (!r || r.offAt) throw new Refused('That boundary is not there.')
      if (r.kind === 'approved') return r
      run(this.db, "UPDATE rules SET kind = 'approved' WHERE id = ?", id)
      append(this.db, {
        actor: ctx.actor,
        kind: 'rule_saved',
        words: `Made a boundary of what Alpha noticed: ${r.words}`,
        data: { rule: id },
        user: ctx.user ?? null,
        module: r.module,
      })
      return this.get(id) as Rule
    })
  }

  // A line switched off (for one Alpha noticed, dismissed), or on again. Off, it is kept and listed,
  // and holds nothing; a standing permission switched off ends its run of yeses.
  switch(id: string, on: boolean, ctx: WriteCtx): Rule {
    if (ctx.actor.kind !== 'person') throw new Refused('Only the person switches a boundary.')
    return tx(this.db, () => {
      const r = this.get(id)
      if (!r) throw new Refused('That boundary is not there.')
      if (!r.offAt === on) return r
      run(
        this.db,
        'UPDATE rules SET off_at = ?, off_by = ? WHERE id = ?',
        on ? null : now(),
        on ? null : `person:${ctx.actor.id ?? ''}`,
        id,
      )
      const c = coveredOf(r)
      const what = r.kind === 'inferred' ? 'what Alpha noticed' : 'a boundary'
      append(this.db, {
        actor: ctx.actor,
        kind: 'rule_switched',
        words: `${on ? 'Switched on' : r.kind === 'inferred' ? 'Dismissed' : 'Switched off'} ${what}: ${r.words}`,
        data: { rule: id, on, ...(c ? { key: keyOf(c) } : {}) },
        user: ctx.user ?? null,
        module: r.module,
      })
      return this.get(id) as Rule
    })
  }

  // A boundary let something through, asked, or refused it: counted, and journaled.
  used(r: Rule, words: string, ctx: WriteCtx, refused = false): void {
    tx(this.db, () => {
      run(this.db, 'UPDATE rules SET uses = uses + 1, last_used_at = ? WHERE id = ?', now(), r.id)
      const c = coveredOf(r)
      append(this.db, {
        actor: ctx.actor,
        kind: refused ? 'refused' : 'allowed',
        words,
        data: { rule: r.id, ...(c ? { key: keyOf(c) } : {}) },
        user: ctx.user ?? null,
        turn: ctx.turn ?? null,
        run: ctx.run ?? null,
        module: r.module,
      })
    })
  }

  // A module, a schedule or an agent removed: its own lines go with it, a schedule's standing
  // permissions too; the journal keeps them.
  removeScoped(
    where: { module?: string; schedule?: { id: string; name: string }; agent?: string },
    ctx: WriteCtx,
  ): number {
    const rules = this.list().filter(
      (r) =>
        (where.module && r.module === where.module) ||
        (where.schedule &&
          (r.schedule === where.schedule.id ||
            r.covers.always?.schedule?.toLowerCase() === where.schedule.name.toLowerCase())) ||
        (where.agent && r.agent === where.agent),
    )
    const of = where.module ? 'its module' : where.schedule ? 'its schedule' : 'its agent'
    for (const r of rules) {
      run(this.db, 'DELETE FROM rules WHERE id = ?', r.id)
      append(this.db, {
        actor: ctx.actor,
        kind: 'rule_removed',
        words: `A boundary went with ${of}: ${r.words}`,
        data: { rule: r.id },
        user: ctx.user ?? null,
        module: r.module,
      })
    }
    return rules.length
  }

  // Standing permissions: the switched-on approved May that covers exactly this, if any.
  covering(c: Covered): Rule | undefined {
    const key = keyOf(c)
    return this.on().find((r) => {
      const own = coveredOf(r)
      return r.side === 'may' && r.kind === 'approved' && !!own && keyOf(own) === key
    })
  }

  // A person's answer on a card for something a permission could cover: yes or no, and whether
  // they changed it first (other words, another row). The count of Always starts here.
  decided(c: Covered, d: { yes: boolean; changed: boolean; card?: string | null }, ctx: WriteCtx) {
    append(this.db, {
      actor: ctx.actor,
      kind: 'decided',
      words: d.yes ? (d.changed ? 'Said yes, after a change.' : 'Said yes.') : 'Said no.',
      data: { key: keyOf(c), yes: d.yes, changed: d.changed },
      user: ctx.user ?? null,
      card: d.card ?? null,
      module: c.module,
    })
  }

  // Unchanged yeses in a row for exactly this, newest back: a no, a change or a switch-off ends it.
  streak(c: Covered): number {
    const key = keyOf(c)
    const lines = all<{ kind: string; data: string }>(
      this.db,
      "SELECT kind, data FROM journal WHERE kind IN ('decided', 'revoked_permission', 'rule_switched') ORDER BY id DESC LIMIT 200",
    )
    let n = 0
    for (const l of lines) {
      const d = parse<{ key?: string; yes?: boolean; changed?: boolean }>(l.data, {})
      if (d.key !== key) continue
      if (l.kind !== 'decided' || !d.yes || d.changed) break
      n++
    }
    return n
  }

  // Whether a card for this offers Always: enough unchanged yeses, and no permission yet.
  offers(c: Covered): boolean {
    return this.streak(c) >= ALWAYS_AFTER && !this.covering(c)
  }

  // Always: an approved May for exactly what the yeses were for.
  grant(c: Covered, sentence: string, ctx: WriteCtx & { card?: string | null }): Rule {
    if (ctx.actor.kind !== 'person')
      throw new Refused('Only the person gives a standing permission.')
    return tx(this.db, () => {
      const had = this.covering(c)
      if (had) return had
      if (this.streak(c) < ALWAYS_AFTER)
        throw new Refused(
          `Always comes after ${ALWAYS_AFTER} yeses in a row without a change; this has ${this.streak(c)}.`,
        )
      const r = this.insert(
        {
          side: 'may',
          module: c.module,
          agent: null,
          user: null,
          schedule: null,
          covers: {
            does: [c.action === 'send_email' || c.action === 'act_on_site' ? 'send' : 'change'],
            always: { action: c.action, place: c.place, schedule: c.schedule },
          },
          said: null,
        },
        'approved',
        sentence,
        { card: ctx.card ?? null },
        ctx,
      )
      append(this.db, {
        actor: ctx.actor,
        kind: 'granted_permission',
        words: `Gave a standing permission: ${sentence}`,
        data: { rule: r.id, key: keyOf(c) },
        user: ctx.user ?? null,
        card: ctx.card ?? null,
        module: c.module,
      })
      return r
    })
  }
}
