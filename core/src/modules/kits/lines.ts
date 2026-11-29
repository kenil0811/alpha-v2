// A kit's own lines into the world (kit API 4; rules build step 4): its rules.yaml, for the module
// and each of its agents, read against the module as it is installed (its tables and fields by
// name), each boundary checked as the person's would be, then kept by its key (world/kit-lines.ts).
// A kit before api 4 ships none, so one that had some before keeps none.
import { type KitBoundarySpec, readKitRules } from '@alpha/kit-sdk'
import { Refused } from '../../world/kinds.ts'
import { type KitBoundary, type KitHow, keepKitLines } from '../../world/kit-lines.ts'
import type { Module, WriteCtx } from '../../world/shape/index.ts'
import type { World } from '../../world/world.ts'

export function takeKitLines(
  world: World,
  module: Module,
  kitDir: string,
  kit: { name: string; api: number },
  ctx: WriteCtx,
) {
  const read = kit.api >= 4 ? readKitRules(kitDir) : { module: null, agents: [] }
  if (typeof read === 'string') throw new Refused(read)
  const boundaries: KitBoundary[] = []
  const how: KitHow[] = []
  const place = (
    rules: NonNullable<typeof read.module>,
    agent: { id: string; key: string } | null,
  ) => {
    const keyOf = (k: string) => (agent ? `agents/${agent.key}:${k}` : k)
    for (const b of rules.boundaries) {
      const spec = world.rules.check({
        side: b.side,
        module: agent ? null : module.id,
        agent: agent?.id ?? null,
        user: null,
        automation: null,
        covers: coversOf(world, module, b),
        said: null,
      })
      boundaries.push({ key: keyOf(b.key), spec, words: world.rules.describe(spec) })
    }
    for (const h of rules.how)
      how.push({ key: keyOf(h.key), words: h.words.trim(), agent: agent?.id ?? null })
  }
  if (read.module) place(read.module, null)
  for (const a of read.agents) {
    const agent = world.agents.shipped(module.id, a.key)
    if (agent) place(a.rules, { id: agent.id, key: a.key })
  }
  return keepKitLines(world.db, module, kit.name, { boundaries, how }, ctx)
}

// What a kit's boundary covers, its tables and fields found among the module's own by name.
function coversOf(world: World, module: Module, b: KitBoundarySpec) {
  const tables = (b.tables ?? []).map((n) => {
    const t = world.shape.ownTable(module.id, n)
    if (!t) throw new Refused(`${module.name}'s line ${b.key} names ${n}, which it does not make.`)
    return t
  })
  const among = tables.length ? tables : world.shape.tables(module.id)
  const fields = (b.fields ?? []).map((n) => {
    const at = among.flatMap((t) => t.fields.filter((f) => f.name === n))
    if (at.length !== 1)
      throw new Refused(
        `${module.name}'s line ${b.key} names the field ${n}, which it can't find once.`,
      )
    return (at[0] as { id: string }).id
  })
  return {
    does: b.does,
    ...(b.through ? { through: b.through } : {}),
    ...(b.to_outside || b.to_inside || b.to
      ? {
          to: {
            ...(b.to_outside ? { outside: b.to_outside } : {}),
            ...(b.to_inside ? { inside: b.to_inside } : {}),
            ...(b.to ? { addresses: b.to } : {}),
          },
        }
      : {}),
    ...(b.sites ? { sites: b.sites } : {}),
    ...(tables.length ? { tables: tables.map((t) => t.id) } : {}),
    ...(fields.length ? { fields } : {}),
    ...(b.on_its_own ? { onItsOwn: true } : {}),
  }
}
