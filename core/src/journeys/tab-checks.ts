// A journey's checks on a tab on a row (tabs on every row): whether the row shows it, where it
// stands, what it says, the values its result holds, and how many saved versions it has. Judged
// once tabs are built; until then each fails, so every check on it waits on its build step.
import { z } from 'zod'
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

// Whether a row shows a tab is judged now (step 1); where a tab stands and what it holds wait on
// its build steps.
export function judgeTab(
  world: World,
  check: { row_tab: { table: string; row: string; tab: string; shows?: boolean | undefined } },
) {
  const c = check.row_tab
  const what = `${c.row}'s ${c.tab} tab`
  const others = Object.keys(c).filter((k) => !['table', 'row', 'tab', 'shows'].includes(k))
  if (c.shows === undefined || others.length)
    return { check: what, ok: false, saw: 'made tabs are not built yet' }
  const t = world.shape.table(c.table)
  const row = t
    ? world.records.list(t.id).find((r) => world.rowName(t, r.values) === c.row)?.id
    : undefined
  if (!t || !row) return { check: what, ok: false, saw: `no row ${c.row} in ${c.table}` }
  const shows = tabsOn(world, row).some(
    (x) => x.key.endsWith(`/${c.tab}`) || x.title.toLowerCase() === c.tab.toLowerCase(),
  )
  return {
    check: `${what} ${c.shows ? 'shows' : 'does not show'}`,
    ok: shows === c.shows,
    saw: shows ? 'it shows' : 'it does not show',
  }
}
