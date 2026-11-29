// How to work: how the person wants things done from now on, in their own words, for everyone, one
// person, a module or one agent, kept in the firm's lines beside the boundaries (step 2's plan, 28
// Nov, call 1; an agent's own from step 4). Nothing in code holds them: Alpha follows them. A line
// kept already is not kept twice. A kit's own line (kit-lines.ts) is switched off, never changed
// or deleted here. The two files they were kept in before are read in once, on a world's first
// start with this, and left as they were.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { KitLine } from './boundary.ts'
import { all, type Db, newId, now, one, run, tx } from './db.ts'
import { append } from './journal.ts'
import { Refused } from './kinds.ts'
import { refuseKitLine, refuseKitSwitch } from './kit-lines.ts'
import type { WriteCtx } from './shape/index.ts'

export interface HowLine {
  id: string
  words: string
  user: string | null // one person's own
  module: string | null // a module's
  agent: string | null // one agent's own
  heading: string | null // a group of its own ("About you")
  madeBy: string
  madeAt: string
  offAt: string | null // switched off: kept, and not followed
  kit: KitLine | null // a kit's own line
}

interface HowRow {
  id: string
  words: string
  user_id: string | null
  module_id: string | null
  agent: string | null
  heading: string | null
  made_by: string
  made_at: string
  off_at: string | null
  kit_module: string | null
  kit_key: string | null
}

const toLine = (r: HowRow): HowLine => ({
  id: r.id,
  words: r.words,
  user: r.user_id,
  module: r.module_id,
  agent: r.agent,
  heading: r.heading,
  madeBy: r.made_by,
  madeAt: r.made_at,
  offAt: r.off_at,
  kit: r.kit_module && r.kit_key ? { module: r.kit_module, key: r.kit_key } : null,
})

export interface HowPlace {
  user?: string | null
  module?: string | null
  agent?: string | null
}

export class HowLines {
  private db: Db

  constructor(db: Db) {
    this.db = db
  }

  // Every line, or those of one place: everyone's (no place), a person's, a module's, an agent's.
  list(where?: HowPlace): HowLine[] {
    const rows = all<HowRow>(
      this.db,
      "SELECT * FROM rules WHERE type = 'how' ORDER BY heading IS NOT NULL, heading, made_at",
    ).map(toLine)
    if (!where) return rows
    return rows.filter(
      (l) =>
        l.user === (where.user ?? null) &&
        l.module === (where.module ?? null) &&
        l.agent === (where.agent ?? null),
    )
  }

  get(id: string): HowLine | undefined {
    const r = one<HowRow>(this.db, "SELECT * FROM rules WHERE id = ? AND type = 'how'", id)
    return r ? toLine(r) : undefined
  }

  // One line kept, in the person's words; the same words in the same place are kept once.
  keep(
    words: string,
    place: HowPlace,
    ctx: WriteCtx,
    heading?: string | null,
    data: Record<string, unknown> = {},
  ): HowLine {
    const w = words.replace(/\s*\n\s*/g, ' ').trim()
    if (!w) throw new Refused('A How to work line says something.')
    const same = this.list(place).find((l) => l.words === w)
    if (same) return same
    return tx(this.db, () => {
      const id = newId('rule')
      run(
        this.db,
        `INSERT INTO rules (id, type, words, kind, module_id, agent, user_id, heading, covers,
           made_by, made_at) VALUES (?, 'how', ?, 'approved', ?, ?, ?, ?, '{"does":[]}', ?, ?)`,
        id,
        w,
        place.module ?? null,
        place.agent ?? null,
        place.user ?? null,
        heading ?? null,
        `${ctx.actor.kind}${ctx.actor.id ? `:${ctx.actor.id}` : ''}`,
        now(),
      )
      append(this.db, {
        actor: ctx.actor,
        kind: 'remembered',
        words: `Will remember: ${w}`,
        data: {
          ...data,
          rule: id,
          for: place.user ? 'me' : place.agent ? 'agent' : place.module ? 'module' : 'everyone',
        },
        user: ctx.user ?? null,
        turn: ctx.turn ?? null,
        module: place.module ?? null,
      })
      return this.get(id) as HowLine
    })
  }

  // Its words changed in place, as typed.
  change(id: string, words: string, ctx: WriteCtx): HowLine {
    const l = this.get(id)
    if (!l) throw new Refused('That line is not there.')
    refuseKitLine(this.db, l.kit, 'rewrite')
    const w = words.replace(/\s*\n\s*/g, ' ').trim()
    if (!w) throw new Refused('A How to work line says something.')
    if (w === l.words) return l
    run(this.db, 'UPDATE rules SET words = ? WHERE id = ?', w, id)
    append(this.db, {
      actor: ctx.actor,
      kind: 'instruction_changed',
      words: `How to work changed: “${l.words}” is now “${w}”`,
      data: { rule: id },
      user: ctx.user ?? null,
      module: l.module,
    })
    return this.get(id) as HowLine
  }

  // Switched off (kept, and not followed) or on again; a kit's own line in a managed module stays on.
  switch(id: string, on: boolean, ctx: WriteCtx): HowLine {
    if (ctx.actor.kind !== 'person') throw new Refused('Only the person switches a line.')
    const l = this.get(id)
    if (!l) throw new Refused('That line is not there.')
    if (!l.offAt === on) return l
    refuseKitSwitch(this.db, l.kit, on)
    run(
      this.db,
      'UPDATE rules SET off_at = ?, off_by = ? WHERE id = ?',
      on ? null : now(),
      on ? null : `person:${ctx.actor.id ?? ''}`,
      id,
    )
    append(this.db, {
      actor: ctx.actor,
      kind: 'instruction_changed',
      words: `${on ? 'Switched on' : 'Switched off'} a How to work line: ${l.words}`,
      data: { rule: id, on },
      user: ctx.user ?? null,
      module: l.module,
    })
    return this.get(id) as HowLine
  }

  // The two files of before, read in once: each "- " line, under its "## " heading when it has
  // one. A journal line says it was done, so it is never done twice; with none, nothing is said.
  readIn(dir: string, ctx: WriteCtx): number {
    if (one(this.db, "SELECT 1 FROM journal WHERE kind = 'how_read_in'")) return 0
    let n = 0
    const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.md')) : []
    for (const f of files) {
      const user = f === 'everyone.md' ? null : f.replace(/\.md$/, '')
      let heading: string | null = null
      for (const line of readFileSync(join(dir, f), 'utf8').split('\n')) {
        if (line.startsWith('## ')) heading = line.slice(3).trim()
        else if (line.startsWith('- ')) {
          this.keep(line.slice(2), { user }, ctx, heading)
          n++
        }
      }
    }
    if (n)
      append(this.db, {
        actor: ctx.actor,
        kind: 'how_read_in',
        words: `Read in ${n} How to work line${n === 1 ? '' : 's'} from before.`,
        data: { lines: n },
      })
    return n
  }
}
