// The tab tool (tabs on every row, step 6, G9 and the tabs doc's answer 9): an agent reads a row's
// tabs as data (each value with where it came from, its as-of time, its saved versions), makes one
// again, and saves what it shows as a version with its words or figures edited, marked as that
// agent's; the rows it came from never change. Through the same doors as the person's window.
import { z } from 'zod'
import { makeTab, saveTabVersion, tabDef, tabView } from '../../modules/tabs.ts'
import { Refused } from '../../world/kinds.ts'
import { tabsOn } from '../../world/tabs/store.ts'
import type { ToolEntry } from '../registry.ts'
import type { Tooling } from './common.ts'
import { guard, guardAsync, ok, tool } from './common.ts'

export function tabTools({ world, hands, ctx }: Tooling): ToolEntry[] {
  // a row's tab by its key or title, on that row only
  const tabOn = (row: string, name: string) => {
    if (!world.records.get(row)) throw new Refused('That row is not there.')
    const t = tabsOn(world, row).find(
      (x) =>
        x.id &&
        (x.key.endsWith(`/${name}`) ||
          x.title.toLowerCase() === name.toLowerCase() ||
          x.id === name),
    )
    const def = t?.id ? tabDef(world, t.id) : null
    if (!def) throw new Refused(`${name} is not a tab on that row.`)
    return def
  }
  const by = () => {
    const a = ctx().actor
    return a.id ? `agent:${a.id}` : 'agent:chief'
  }
  const shown = (row: string, name: string, choice: Record<string, string>, version?: string) => {
    const t = tabOn(row, name)
    const v = tabView(world, t, row, choice, version ?? null, ctx().user)
    return {
      tab: t.title,
      choice: v.choice,
      choosers: v.choosers.map((c) => ({ key: c.key, options: c.options })),
      state: v.state,
      as_of: v.made?.madeAt ?? null,
      version: v.showing,
      versions: v.versions.map((x) => ({ id: x.id, name: x.name, by: x.by, at: x.madeAt })),
      needs: v.needs,
      values: v.made?.values ?? null,
    }
  }
  return [
    tool(
      'tab',
      [
        'A row’s tabs (a client’s Report): list them, read one as data (each value with where it came from, its as-of time, its saved versions), make one again (regenerate), or save what it shows as a version under a name with values edited (edits: { key: words or a figure }), marked as yours. An edit lives in that version alone; the rows a value came from never change: change a row with write or change instead.',
        'Actions: list (row), read (row, tab, choice?, version?), regenerate (row, tab, choice?), save (row, tab, name, edits?, choice?, from: a saved version’s id to edit and save again under its own name).',
      ].join('\n'),
      {
        action: z.enum(['list', 'read', 'regenerate', 'save']),
        row: z.string(),
        tab: z.string().optional(),
        choice: z.record(z.string(), z.string()).optional(),
        version: z.string().optional(),
        name: z.string().optional(),
        from: z.string().optional(),
        edits: z.record(z.string(), z.string()).optional(),
      },
      async (a) =>
        guardAsync(async () => {
          if (a.action === 'list')
            return ok(
              tabsOn(world, a.row).map((t) => ({
                tab: t.key.split('/').pop(),
                title: t.title,
                made: !!t.maker,
              })),
            )
          if (!a.tab) throw new Refused('Name the tab.')
          if (a.action === 'read') return ok(shown(a.row, a.tab, a.choice ?? {}, a.version))
          const t = tabOn(a.row, a.tab)
          if (a.action === 'regenerate') {
            const runner = hands?.runner
            if (!runner || !t.maker)
              throw new Refused(`${t.title} is drawn from its rows: nothing to make.`)
            const out = await makeTab(world, runner, t, a.row, a.choice ?? {}, { user: ctx().user })
            return ok({ made: out, ...shown(a.row, a.tab, a.choice ?? {}) })
          }
          const id = saveTabVersion(world, t, a.row, {
            choice: a.choice ?? {},
            from: a.from ?? null,
            name: a.name ?? '',
            words: a.edits ?? {},
            by: by(),
          })
          return ok({ saved: id, ...shown(a.row, a.tab, a.choice ?? {}, id) })
        }),
    ),
  ]
}
