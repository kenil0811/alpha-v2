// A journey's checks on a tab on a row (tabs on every row): whether the row shows it, where it
// stands, what it says, the values its result holds, and how many saved versions it has.
import { z } from 'zod'
import { tabDef, tabView } from '../modules/tabs.ts'
import { tabsOn } from '../world/tabs/store.ts'
import type { World } from '../world/world.ts'

export const TabChecks = [
  z.object({
    row_tab: z.object({
      table: z.string(),
      row: z.string(),
      tab: z.string(),
      choice: z.record(z.string(), z.string()).optional(),
      shows: z.boolean().optional(),
      state: z.enum(['made', 'making', 'failed', 'cannot']).optional(),
      says: z.string().optional(),
      values: z.record(z.string(), z.union([z.number(), z.string()])).optional(),
      as_of: z.boolean().optional(),
      versions: z.number().optional(),
    }),
  }),
] as const

type Check = z.infer<(typeof TabChecks)[0]>

// a kept value as the check names it: a money value by its amount, a sourced one by its value
const plainOf = (v: unknown): unknown => {
  const inner = v && typeof v === 'object' && 'value' in v ? (v as { value: unknown }).value : v
  return inner && typeof inner === 'object' && 'amount' in inner
    ? (inner as { amount: unknown }).amount
    : inner
}

// Whether a row shows a tab (step 1), where it stands, what it says, what its result holds, and its
// saved versions (none until step 3 builds saving).
export function judgeTab(world: World, check: Check) {
  const c = check.row_tab
  const what = `${c.row}'s ${c.tab} tab`
  const t = world.shape.table(c.table)
  const row = t
    ? world.records.list(t.id).find((r) => world.rowName(t, r.values) === c.row)?.id
    : undefined
  if (!t || !row) return { check: what, ok: false, saw: `no row ${c.row} in ${c.table}` }
  const tab = tabsOn(world, row).find(
    (x) => x.key.endsWith(`/${c.tab}`) || x.title.toLowerCase() === c.tab.toLowerCase(),
  )
  if (c.shows !== undefined)
    return {
      check: `${what} ${c.shows ? 'shows' : 'does not show'}`,
      ok: !!tab === c.shows,
      saw: tab ? 'it shows' : 'it does not show',
    }
  const def = tab?.id ? tabDef(world, tab.id) : null
  if (!def) return { check: what, ok: false, saw: 'the row does not show it' }
  const v = tabView(world, def, row, c.choice ?? {})
  const wrong: string[] = []
  if (c.state && v.state !== c.state)
    wrong.push(`it is ${v.state}${v.words ? ` (${v.words})` : ''}`)
  const said = [v.words, v.needs].filter(Boolean).join(' ')
  if (c.says && !said.toLowerCase().includes(c.says.toLowerCase()))
    wrong.push(`it says ${JSON.stringify(said)}`)
  if (c.as_of !== undefined && !!v.made?.madeAt !== c.as_of)
    wrong.push(v.made ? `as of ${v.made.madeAt}` : 'nothing made, so no as-of time')
  for (const [k, want] of Object.entries(c.values ?? {})) {
    const got = plainOf(v.made?.values[k])
    if (String(got) !== String(want)) wrong.push(`${k} is ${JSON.stringify(got ?? null)}`)
  }
  if (c.versions !== undefined) {
    const n = (
      world.db
        .prepare(
          "SELECT COUNT(*) AS n FROM tab_results WHERE tab_id = ? AND record_id = ? AND kind = 'saved'",
        )
        .get(def.id, row) as { n: number }
    ).n
    if (n !== c.versions) wrong.push(`${n} saved version${n === 1 ? '' : 's'}`)
  }
  const asked = Object.entries(c)
    .filter(([k]) => !['table', 'row', 'tab', 'choice'].includes(k))
    .map(([k, x]) => `${k} ${JSON.stringify(x)}`)
    .join(', ')
  return {
    check: `${what}: ${asked}`,
    ok: !wrong.length,
    saw: wrong.length ? wrong.join('; ') : `${v.state}${v.made ? `, as of ${v.made.madeAt}` : ''}`,
  }
}
