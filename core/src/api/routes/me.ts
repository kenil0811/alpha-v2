import { z } from 'zod'
import { Refused } from '../../world/kinds.ts'
import { personOfMember } from '../../world/members.ts'
import { atNumber } from '../../world/shape/numbers.ts'
import {
  cardPlaces,
  cardWidths,
  chartLooks,
  drawnTables,
  keptRecords,
  keptTabs,
  listOrders,
  setCardPlace,
  setCardWidth,
  setChartLook,
  setDrawn,
  setListOrder,
  setRecord,
  setTabs,
} from '../../world/table-prefs.ts'
import { VIEW_KINDS } from '../../world/views.ts'
import {
  PICTURE_MAX,
  setWorkspace,
  workspaceName,
  workspacePicture,
} from '../../world/workspace.ts'
import type { Ctx } from '../ctx.ts'
import { CARD_WIDTHS, type CardWidth, CHART_LOOKS, type ChartLook } from '../me-types.ts'
import type { FoundRow, Layout, Me, ViewOf } from '../types.ts'
import { listed } from '../views.ts'

export function registerMe(ctx: Ctx): void {
  const { app, world, user, options, visiting } = ctx

  const layoutOf = (): Layout => {
    const folded = world.preference(user.id, 'rail_folded_modules')
    const hidden = world.preference(user.id, 'rail_hidden_modules')
    const pinned = world.preference(user.id, 'rail_pinned_modules')
    const panel = Number(world.preference(user.id, 'panel_width'))
    const n = (key: string) => {
      const v = Number(world.preference(user.id, key))
      return Number.isFinite(v) && v > 0 ? v : null
    }
    return {
      railFolded: world.preference(user.id, 'rail_folded') === 'yes',
      folded: folded ? (JSON.parse(folded) as string[]) : [],
      hidden: hidden ? (JSON.parse(hidden) as string[]) : [],
      pinned: pinned ? (JSON.parse(pinned) as string[]) : [],
      railWidth: n('rail_width'),
      panel: Number.isFinite(panel) && panel > 0 ? panel : null,
      assistant: world.preference(user.id, 'assistant_folded') === 'yes' ? 'folded' : 'open',
      pageSize: n('page_size'),
      agent: world.preference(user.id, 'agent_chosen'),
      listOrder: listOrders(world.db, user.id),
      viewOf: drawnTables(world.db, user.id) as Record<string, ViewOf>,
      tabs: keptTabs(world.db, user.id),
      records: keptRecords(world.db, user.id),
      // a width that no longer reads is as good as none
      cardWidth: Object.fromEntries(
        Object.entries(cardWidths(world.db, user.id)).filter(([, w]) =>
          (CARD_WIDTHS as readonly string[]).includes(w),
        ),
      ) as Record<string, CardWidth>,
      cardPlace: cardPlaces(world.db, user.id),
      chartLook: Object.fromEntries(
        Object.entries(chartLooks(world.db, user.id)).filter(([, l]) =>
          (CHART_LOOKS as readonly string[]).includes(l),
        ),
      ) as Record<string, ChartLook>,
    }
  }

  app.get('/api/me', async (): Promise<Me> => {
    const theme = world.preference(user.id, 'theme')
    const size = world.preference(user.id, 'text_size')
    const visit = visiting()
    return {
      user: { id: user.id, name: user.name, role: user.role },
      person: personOfMember(world, user.id),
      signIn: !!options.signIn,
      ...(options.space ? { space: true as const } : {}),
      ...(visit ? { visit: { person: visit.owner.name, fixing: visit.fixing } } : {}),
      developer: options.data?.install().developer ?? false,
      tenant: world.tenant,
      theme: theme === 'light' || theme === 'dark' ? theme : 'mac',
      textSize: size === 'small' || size === 'large' ? size : 'medium',
      layout: layoutOf(),
      plugins: options.pluginsOn ?? [],
      workspace: workspaceOf(),
    }
  })

  // The workspace's name and picture: one for the whole Alpha, the owner's to set (rules A6).
  const workspaceOf = () => {
    const pic = workspacePicture(world.db)
    return {
      name: workspaceName(world.db),
      picture: pic ? `/api/workspace/picture?v=${pic.version}` : null,
    }
  }
  app.get('/api/workspace/picture', async (_req, reply) => {
    const pic = workspacePicture(world.db)
    if (!pic) return reply.code(404).send({ problem: 'This workspace has no picture.' })
    return reply.header('content-type', pic.type).header('cache-control', 'private').send(pic.bytes)
  })
  app.post('/api/workspace', async (req) => {
    if (user.role !== 'owner') throw new Refused('Only the owner names the workspace.')
    const given = z
      .object({
        name: z.string().max(80).nullable().optional(),
        picture: z
          .string()
          .max(PICTURE_MAX)
          .regex(/^data:image\/(png|jpeg|webp);base64,/)
          .nullable()
          .optional(),
        // each card named is kept on its own (none gives it back its own width)
        cardWidth: z.record(z.string(), z.enum(CARD_WIDTHS).nullable()).optional(),
      })
      .parse(req.body)
    setWorkspace(world.db, given, { kind: 'person', id: user.id })
    return workspaceOf()
  })

  // How the person left the window: the rail, its folds, the side conversation's width.
  app.post('/api/layout', async (req): Promise<Layout> => {
    const given = z
      .object({
        railFolded: z.boolean().optional(),
        folded: z.array(z.string()).optional(),
        hidden: z.array(z.string()).optional(),
        pinned: z.array(z.string()).optional(),
        panel: z.number().int().positive().nullable().optional(),
        railWidth: z.number().int().positive().nullable().optional(),
        assistant: z.enum(['open', 'folded']).optional(),
        pageSize: z.number().int().positive().nullable().optional(),
        agent: z.string().nullable().optional(),
        // each table named is kept on its own (none forgets it); tables not named stay as they are
        listOrder: z.record(z.string(), z.array(z.string()).nullable()).optional(),
        viewOf: z
          .record(
            z.string(),
            z
              .object({
                kind: z.enum(VIEW_KINDS),
                by: z.string().nullable(),
                until: z.string().nullable(),
                group: z.string().nullable(),
                measure: z.string().nullable(),
              })
              .nullable(),
          )
          .optional(),
        // each table (or person, company) named is kept on its own, as a module's tabs are
        records: z
          .record(
            z.string(),
            z
              .object({
                hidden: z.array(z.string()),
                tabs: z.array(z.string()),
                away: z.array(z.string()).optional(),
                picks: z.record(z.string(), z.record(z.string(), z.string())).optional(),
              })
              .nullable(),
          )
          .optional(),
        // each module named is kept on its own (none forgets it); modules not named stay as they are
        tabs: z
          .record(
            z.string(),
            z
              .object({
                order: z.array(z.string()),
                hidden: z.array(z.string()),
                pinned: z.array(z.string()),
              })
              .nullable(),
          )
          .optional(),
        // each card named is kept on its own (none gives it back its own width)
        cardWidth: z.record(z.string(), z.enum(CARD_WIDTHS).nullable()).optional(),
        cardPlace: z
          .record(
            z.string(),
            z
              .object({ x: z.number().int().min(0).max(47), y: z.number().int().min(0).max(5000) })
              .nullable(),
          )
          .optional(),
        // each chart named is kept on its own (none gives it back its first look)
        chartLook: z.record(z.string(), z.enum(CHART_LOOKS).nullable()).optional(),
      })
      .parse(req.body)
    const num = (v: number | null | undefined) => (v === null ? null : String(v))
    if (given.railWidth !== undefined)
      world.setPreference(user.id, 'rail_width', num(given.railWidth))
    if (given.pageSize !== undefined) world.setPreference(user.id, 'page_size', num(given.pageSize))
    if (given.assistant !== undefined)
      world.setPreference(user.id, 'assistant_folded', given.assistant === 'folded' ? 'yes' : null)
    if (given.agent !== undefined) world.setPreference(user.id, 'agent_chosen', given.agent)
    if (given.railFolded !== undefined)
      world.setPreference(user.id, 'rail_folded', given.railFolded ? 'yes' : null)
    if (given.folded !== undefined)
      world.setPreference(
        user.id,
        'rail_folded_modules',
        given.folded.length ? JSON.stringify(given.folded) : null,
      )
    if (given.hidden !== undefined)
      world.setPreference(
        user.id,
        'rail_hidden_modules',
        given.hidden.length ? JSON.stringify(given.hidden) : null,
      )
    if (given.pinned !== undefined)
      world.setPreference(
        user.id,
        'rail_pinned_modules',
        given.pinned.length ? JSON.stringify(given.pinned) : null,
      )
    for (const [table, ids] of Object.entries(given.listOrder ?? {}))
      setListOrder(world.db, user.id, table, ids)
    for (const [table, drawn] of Object.entries(given.viewOf ?? {}))
      setDrawn(world.db, user.id, table, drawn)
    for (const [module, tabs] of Object.entries(given.tabs ?? {}))
      setTabs(world.db, user.id, module, tabs)
    for (const [scope, r] of Object.entries(given.records ?? {}))
      setRecord(world.db, user.id, scope, r)
    for (const [card, width] of Object.entries(given.cardWidth ?? {}))
      setCardWidth(world.db, user.id, card, width)
    for (const [card, place] of Object.entries(given.cardPlace ?? {}))
      setCardPlace(world.db, user.id, card, place)
    for (const [chart, look] of Object.entries(given.chartLook ?? {}))
      setChartLook(world.db, user.id, chart, look)
    if (given.panel !== undefined)
      world.setPreference(user.id, 'panel_width', given.panel === null ? null : String(given.panel))
    return layoutOf()
  })

  // The person's look and text size, kept with them so they follow them to another window.
  app.post('/api/appearance', async (req) => {
    const { theme, textSize } = z
      .object({
        theme: z.enum(['mac', 'light', 'dark']).optional(),
        textSize: z.enum(['small', 'medium', 'large']).optional(),
      })
      .parse(req.body)
    if (theme) world.setPreference(user.id, 'theme', theme === 'mac' ? null : theme)
    if (textSize) world.setPreference(user.id, 'text_size', textSize === 'medium' ? null : textSize)
    return { ok: true }
  })

  // what a number (1.3.4) names, first in Find: a module, a table or a row
  const numbered = (words: string): FoundRow[] => {
    const at = /^\d+(\.\d+)*$/.test(words) ? atNumber(world.db, words) : null
    if (at?.kind === 'module') {
      const m = world.shape.module(at.id)
      return m ? [{ label: m.name, hint: `Module ${words}`, href: `#/module/${m.id}` }] : []
    }
    if (at?.kind === 'table') {
      const t = world.shape.table(at.id)
      return t ? [{ label: t.name, hint: `Table ${words}`, href: `#/table/${t.id}` }] : []
    }
    const rec = at ? world.records.get(at.id) : undefined
    if (!rec) return []
    const label = world.rowName(rec.table, rec.record.values) || 'A row'
    return [
      { label, hint: `${rec.table.name} ${words}`, href: `#/table/${rec.table.id}/${at?.id}` },
    ]
  }

  // Find (⌘K): rows by their words, each opening where it is; a number, what it names.
  app.get('/api/find', async (req): Promise<FoundRow[]> => {
    const { words } = z.object({ words: z.string().trim().min(1) }).parse(req.query)
    const found = numbered(words)
    if (found.length) return found
    const people: FoundRow[] = [
      ...world.people.list('person', words).slice(0, 5),
      ...world.people.list('company', words).slice(0, 3),
    ].map((p) => ({
      label: p.name,
      hint: p.kind === 'company' ? 'Company' : (p.companies[0] ?? p.emails[0] ?? 'Person'),
      href: `#/people/${p.id}`,
    }))
    return [
      ...people,
      ...world
        .search(words, 12)
        .filter((h) => h.what === 'record')
        .flatMap((h) => {
          const rec = world.records.get(h.id)
          // People's own Contacts is found as the people above, not again as its rows
          if (!rec || !listed(rec.table)) return []
          return [
            {
              label: world.rowName(rec.table, rec.record.values),
              hint: rec.table.name,
              href: `#/table/${rec.table.id}/${h.id}`,
            },
          ]
        })
        .slice(0, 8),
    ]
  })
}
