// How to work: how the person wants things done from now on, in their own words, for everyone, one
// person or a module, kept in the firm's lines beside the boundaries (step 2's plan, 28 Nov, call
// 1). Nothing in code holds them: Alpha follows them. A line kept already is not kept twice. The
// two files they were kept in before are read in once, on a world's first start with this, and
// left as they were.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { all, type Db, newId, now, one, run, tx } from './db.ts'
import { append } from './journal.ts'
import { Refused } from './kinds.ts'
import type { WriteCtx } from './shape/index.ts'

export interface HowLine {
  id: string
  words: string
  user: string | null // one person's own
  module: string | null // a module's
  heading: string | null // a group of its own ("About you")
  madeBy: string
  madeAt: string
}

interface HowRow {
  id: string
  words: string
  user_id: string | null
  module_id: string | null
  heading: string | null
  made_by: string
  made_at: string
}

const toLine = (r: HowRow): HowLine => ({
  id: r.id,
  words: r.words,
  user: r.user_id,
  module: r.module_id,
  heading: r.heading,
  madeBy: r.made_by,
  madeAt: r.made_at,
})

export interface HowPlace {
  user?: string | null
  module?: string | null
}

export class HowLines {
  private db: Db

  constructor(db: Db) {
    this.db = db
  }

  // Every line, or those of one place: everyone's (user and module none), a person's, a module's.
  list(where?: HowPlace): HowLine[] {
    const rows = all<HowRow>(
      this.db,
      "SELECT * FROM rules WHERE type = 'how' ORDER BY heading IS NOT NULL, heading, made_at",
    ).map(toLine)
    if (!where) return rows
    return rows.filter(
      (l) => l.user === (where.user ?? null) && l.module === (where.module ?? null),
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
        `INSERT INTO rules (id, type, words, kind, module_id, user_id, heading, covers, made_by,
           made_at) VALUES (?, 'how', ?, 'approved', ?, ?, ?, '{"does":[]}', ?, ?)`,
        id,
        w,
        place.module ?? null,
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
          for: place.user ? 'me' : place.module ? 'module' : 'everyone',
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
