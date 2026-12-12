// What the panel of something connected says besides how it stands (ui-rules L29; Kenil, 12 Dec:
// "what's the use of this if it's not giving any details"): since when, the modules that use it, and
// its access history, what Alpha did there lately. All of it read from the record: a connector's
// reads, and what the person's own agents did through it or on its site, never another person's.
// And the boundaries about it, an Always among them, so the panel never says something asks first
// that the person has let go.
import { siteOf } from '@alpha/connector-sdk'
import { tableOf } from '../connectors/places.ts'
import type { Did } from '../engine/acting.ts'
import { agentName } from '../modules/automations.ts'
import { connectorsOf } from '../modules/runs/walls.ts'
import { CHIEF } from '../world/agents/index.ts'
import { ownerOf } from '../world/connections.ts'
import { one } from '../world/db.ts'
import type { Line } from '../world/journal.ts'
import { readersOf } from '../world/reads.ts'
import type { Module } from '../world/shape/index.ts'
import type { ConnectionAboutView } from './connector-types.ts'
import type { Ctx } from './ctx.ts'
import { concerns, letsGo, ruleViews } from './rule-view.ts'

const LATELY = 8 // how many of the newest the panel shows
const NOTHING = 'Checked, nothing new' // a read that brought nothing: only the newest is said

export function connectionAbout(ctx: Ctx, ids: string[], site: string | null): ConnectionAboutView {
  const { world, engine, user } = ctx
  const conns = ids.flatMap((id) => {
    const k = world.connections.get(id)
    return k && (user.role === 'owner' || ownerOf(k) === user.id) ? [k] : []
  })
  const found = conns.flatMap((k) => engine.connectors?.find(k.connector) ?? [])

  // the modules whose scripts read through it, or that read a table it fills
  const uses = new Map<string, Module>()
  for (const c of found) {
    for (const m of world.shape.modules())
      if (connectorsOf(m.dir).has(c.manifest.name.toLowerCase())) uses.set(m.id, m)
    for (const spec of c.tables) {
      const t = tableOf(world, c, spec.name)
      if (!t) continue
      const names = [t.name, t.key].flatMap((x) => (x ? [x.toLowerCase()] : []))
      for (const r of readersOf(world, t.module))
        if (r.tables.some((x) => names.includes(x.toLowerCase()))) uses.set(r.module.id, r.module)
    }
  }
  const last = (m: Module) =>
    one<{ at: string | null }>(
      world.db,
      'SELECT max(started_at) AS at FROM runs WHERE module_id = ?',
      m.id,
    )?.at ?? null

  // what its own connector read: each that brought something or failed, and the newest that did not
  const mine = new Set(conns.map((k) => k.id))
  const quiet = new Set<unknown>()
  const reads = mine.size
    ? newest(world.lines({ kinds: ['connection_read'], limit: 500 })).flatMap((l) => {
        if (!mine.has(String(l.data.connection))) return []
        const account = conns.find((k) => k.id === l.data.connection)?.account ?? ''
        const words = readWords(l, account)
        if (words === NOTHING) {
          if (quiet.has(l.data.connection)) return []
          quiet.add(l.data.connection)
        }
        return [{ id: l.id, at: l.at, words, by: null, failed: l.data.state === 'failed' }]
      })
    : []

  // what the person's agents did through it, or on its pages
  const tools = new Set(found.map((c) => `mcp__${c.manifest.name}__`))
  // on a site: each page opened there, and each step that put something into it, once it was done
  const put = new Map(
    (site ? world.lines({ kinds: ['called'], user: user.id, limit: 3000 }) : []).flatMap((l) => {
      const d = l.data.did as Did | undefined
      return d && l.data.ok && siteOf(d.site) === site ? [[String(l.data.call), d.words]] : []
    }) as [string, string][],
  )
  const did = world
    .lines({ kinds: ['call'], user: user.id, limit: 3000 })
    .filter((l) => {
      if (put.has(String(l.data.call))) return true
      const tool = String(l.data.tool ?? '')
      if ([...tools].some((t) => tool.startsWith(t))) return true
      const url = (l.data.input as { url?: unknown } | undefined)?.url
      return !!site && typeof url === 'string' && siteAt(url) === site
    })
    .map((l) => ({
      id: l.id,
      at: l.at,
      words: put.get(String(l.data.call)) ?? l.words.replace(/^[A-Z][\w ]{1,20}: (?=[A-Z])/, ''),
      by: agentName(world, l.agent ?? CHIEF),
      failed: false,
    }))

  // the boundaries and the Always that are about it: what truly asks first there, and what does not
  const { ruleOut } = ruleViews(ctx)
  const it = { connectors: found, site, user: user.id }
  const set = world.rules.list().filter((r) => concerns(r, it))

  const all = [...reads, ...did].sort((a, b) => b.id - a.id)
  return {
    since: conns.map((k) => k.createdAt).sort()[0] ?? null,
    usedBy: [...uses.values()].map((m) => ({ id: m.id, name: m.name, lastRunAt: last(m) })),
    boundaries: [...set.filter((r) => !r.offAt), ...set.filter((r) => r.offAt)].map(ruleOut),
    letsGo: set.some((r) => letsGo(r, it)),
    // the same thing done again and again is said once, at its newest
    did: all
      .filter((x, i) => {
        const before = all[i - 1]
        return !before || before.words !== x.words || before.by !== x.by
      })
      .slice(0, LATELY),
  }
}

const siteAt = (url: string): string | null =>
  URL.canParse(url) ? siteOf(new URL(url).host) : null

const newest = (ls: Line[]): Line[] => [...ls].sort((a, b) => b.id - a.id)

// A read in the words of what it brought: "1,630 new in LinkedIn connections"; one that failed in
// its own, without the account, which the panel names already.
function readWords(l: Line, account: string): string {
  if (l.data.state === 'failed') return account ? l.words.replace(` ${account}`, '') : l.words
  const n = (x: number) => x.toLocaleString('en-US')
  const tally = Object.values(
    (l.data.tally ?? {}) as Record<string, { name: string; added: number; changed: number }>,
  )
  const brought = tally
    .filter((t) => t.added || t.changed)
    .map((t) =>
      [t.added && `${n(t.added)} new`, t.changed && `${n(t.changed)} changed`]
        .filter(Boolean)
        .join(' and ')
        .concat(` in ${t.name}`),
    )
  return brought.length ? brought.join(', ') : NOTHING
}
