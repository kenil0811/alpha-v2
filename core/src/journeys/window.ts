// A journey's steps the person takes in the window, through the window's own routes as the window
// calls them: a value typed over a row's, a row removed, Reset on a value, asking before new
// websites turned on or off in Permissions, and a memory changed or deleted on the Memory page or
// a change to one reverted in Logs (memory step 5). A row is named by its name as the window shows it, or
// by its own key as a reader landed it.
import { z } from 'zod'
import type { MemoriesView } from '../api/agent-types.ts'
import type { buildServer } from '../api/server.ts'
import type { RunView } from '../api/types.ts'
import type { World } from '../world/world.ts'
import { AS_WINDOW as HEADERS } from './headers.ts'

const Row = { table: z.string(), row: z.string() }
export const Edit = z.object({ ...Row, field: z.string(), to: z.unknown() })
export const Remove = z.object(Row)
export const Reset = z.object({ ...Row, field: z.string() })
// a tab on a row, as the person uses it (tabs on every row): opened, refreshed, its words edited and
// saved as a version, or a figure changed at its source (the tabs doc's call 39)
export const RowTab = z.object({
  ...Row,
  tab: z.string(),
  choice: z.record(z.string(), z.string()).optional(),
  act: z.enum(['open', 'refresh', 'edit', 'save', 'discard', 'change_source']),
  words: z.string().optional(), // the words an edit writes, or the value a source takes
  name: z.string().optional(), // a saved version's
  edits: z.record(z.string(), z.string()).optional(), // a version's words, by the tab's value key
})

// a memory on the Memory page, by words it holds: its words changed, or deleted; or Revert in Logs
// on the change to a memory whose words match
export const MemoryPage = z.object({
  change: z.object({ matches: z.string(), to: z.string() }).optional(),
  delete: z.string().optional(),
  revert: z.string().optional(),
})

export interface WindowStep {
  memory_page?: z.infer<typeof MemoryPage> | undefined
  edit?: z.infer<typeof Edit> | undefined
  remove?: z.infer<typeof Remove> | undefined
  reset?: z.infer<typeof Reset> | undefined
  row_tab?: z.infer<typeof RowTab> | undefined
  ask_before_sites?: boolean | undefined
}

// The lines a turn's Revert takes back: rows written, a memory noted, a call that can be undone.
export const TAKEN_BACK = ['wrote', 'changed', 'removed', 'landed', 'called', 'noted']
export const takenBack = (l: { kind: string; data: Record<string, unknown> }) =>
  l.kind === 'called' ? !!l.data.undo : l.kind !== 'noted' || !!l.data.memories

// Whether a step is one the person takes in the window.
export const isWindowStep = (s: WindowStep) =>
  !!(
    s.edit ||
    s.remove ||
    s.reset ||
    s.row_tab ||
    s.memory_page ||
    s.ask_before_sites !== undefined
  )

// What the step did, in words. A row that is not there fails the journey; a refusal is said in the
// window's own words and judged by the step's checks, as some refusals are the point (D8).
export async function inWindow(
  app: ReturnType<typeof buildServer>,
  world: World,
  step: WindowStep,
): Promise<{ ok: boolean; what: string }> {
  if (step.row_tab) return rowTab(app, world, step.row_tab)
  if (step.memory_page) return memoryPage(app, step.memory_page)
  if (step.ask_before_sites !== undefined) {
    const on = step.ask_before_sites
    const url = '/api/rules/ask-before-sites'
    const r = await app.inject({ method: 'POST', url, headers: HEADERS, payload: { on } })
    const what = `Turned ${on ? 'on' : 'off'} asking before agents and scripts open a new website`
    return { ok: r.statusCode === 200, what }
  }
  const s = step.edit ?? step.remove ?? step.reset
  if (!s) throw new Error('A step in the window edits, removes or resets.')
  const t = world.shape.table(s.table)
  const row = t
    ? (world.records.list(t.id).find((r) => world.rowName(t, r.values) === s.row)?.id ??
      world.records.byKey(t.id, s.row))
    : undefined
  if (!t || !row) return { ok: false, what: `**No row ${s.row} in ${s.table}.**` }
  const [url, body, what] = step.edit
    ? [
        `/api/tables/${t.id}/rows/${row}`,
        { field: step.edit.field, value: step.edit.to },
        `Typed ${JSON.stringify(step.edit.to)} over ${s.row}'s ${step.edit.field} in ${t.name}`,
      ]
    : step.remove
      ? [`/api/tables/${t.id}/rows/remove`, { rows: [row] }, `Removed ${s.row} from ${t.name}`]
      : [
          `/api/tables/${t.id}/rows/${row}/reset`,
          { field: step.reset?.field },
          `Pressed Reset on ${s.row}'s ${step.reset?.field} in ${t.name}`,
        ]
  const r = await app.inject({ method: 'POST', url, headers: HEADERS, payload: body })
  if (r.statusCode === 200) return { ok: true, what }
  if (r.statusCode === 409)
    return { ok: true, what: `${what}: the window refused it: ${r.json().problem}` }
  return { ok: false, what: `**${what}: the window answered ${r.statusCode}:** ${r.body}` }
}

// A tab on a row opened or refreshed, as the window does: the first open makes it, Refresh makes it
// again; the step ends once the make is done, as the person sees it end. Editing a tab's words and
// changing a figure at its source come with tabs step 3.
async function rowTab(
  app: ReturnType<typeof buildServer>,
  world: World,
  s: z.infer<typeof RowTab>,
): Promise<{ ok: boolean; what: string }> {
  if (s.act !== 'open' && s.act !== 'refresh' && s.act !== 'save')
    throw new Error(`A tab's ${s.act} is not a step a journey takes yet.`)
  const t = world.shape.table(s.table)
  const row = t
    ? world.records.list(t.id).find((r) => world.rowName(t, r.values) === s.row)?.id
    : undefined
  if (!t || !row) return { ok: false, what: `**No row ${s.row} in ${s.table}.**` }
  const list = await app.inject({ method: 'GET', url: `/api/rows/${row}/tabs`, headers: HEADERS })
  const tab = (list.json() as { id: string | null; key: string; title: string }[]).find(
    (x) => x.key.endsWith(`/${s.tab}`) || x.title.toLowerCase() === s.tab.toLowerCase(),
  )
  if (!tab?.id) return { ok: false, what: `**${s.row} has no ${s.tab} tab.**` }
  const choice = s.choice ?? {}
  const base = `/api/rows/${row}/tabs/${tab.id}`
  const look = `${base}?choice=${encodeURIComponent(JSON.stringify(choice))}`
  const what = `${s.act === 'open' ? 'Opened' : s.act === 'save' ? `Saved as “${s.name ?? 'A version'}”` : 'Pressed Regenerate on'} ${s.row}'s ${tab.title} tab${
    Object.keys(choice).length ? ` for ${Object.values(choice).join(', ')}` : ''
  }`
  // Edit, its words changed, and Save version under a name
  if (s.act === 'save') {
    const saved = await app.inject({
      method: 'POST',
      url: `${base}/versions`,
      headers: HEADERS,
      payload: { choice, name: s.name ?? 'A version', words: s.edits ?? {} },
    })
    return saved.statusCode === 200
      ? { ok: true, what }
      : { ok: true, what: `${what}: the window refused it: ${saved.json().problem}` }
  }
  let r =
    s.act === 'open'
      ? await app.inject({ method: 'GET', url: look, headers: HEADERS })
      : await app.inject({
          method: 'POST',
          url: `${base}/make`,
          headers: HEADERS,
          payload: { choice },
        })
  if (r.statusCode !== 200)
    return { ok: false, what: `**${what}: the window answered ${r.statusCode}:** ${r.body}` }
  // as the window does: ask again while it is being made
  const until = Date.now() + 10 * 60_000
  while ((r.json() as { state: string }).state === 'making' && Date.now() < until) {
    await new Promise((done) => setTimeout(done, 500))
    r = await app.inject({ method: 'GET', url: look, headers: HEADERS })
  }
  const v = r.json() as { state: string; words: string | null }
  return { ok: true, what: `${what}: ${v.state}${v.words ? ` (${v.words})` : ''}` }
}

// A memory changed or deleted on the Memory page, or Revert pressed in Logs on a change to one.
async function memoryPage(
  app: ReturnType<typeof buildServer>,
  s: z.infer<typeof MemoryPage>,
): Promise<{ ok: boolean; what: string }> {
  const get = async <T>(url: string) =>
    (await app.inject({ method: 'GET', url, headers: HEADERS })).json() as T
  const post = (url: string, payload: object = {}) =>
    app.inject({ method: 'POST', url, headers: HEADERS, payload })
  if (s.revert) {
    const logs = await get<RunView[]>('/api/activity')
    const e = logs.find(
      (r) => r.kind === 'memory' && r.undo && new RegExp(s.revert ?? '', 'i').test(r.words ?? ''),
    )
    if (!e?.undo)
      return { ok: false, what: `**No change to a memory matching ${s.revert} in Logs.**` }
    const r = await post('/api/undo', e.undo.target)
    return r.statusCode === 200
      ? { ok: true, what: `Pressed Revert on “${e.words}” in Logs: ${r.json().words}` }
      : { ok: false, what: `**Revert on “${e.words}” answered ${r.statusCode}:** ${r.body}` }
  }
  const page = await get<MemoriesView>('/api/memories')
  const words = s.change?.matches ?? s.delete ?? ''
  const m = [...page.firm, ...page.yours].find((x) => new RegExp(words, 'i').test(x.text))
  if (!m) return { ok: false, what: `**No memory matching ${words} on the Memory page.**` }
  const r = s.change
    ? await post(`/api/memories/${m.id}`, { text: s.change.to })
    : await post(`/api/memories/${m.id}/remove`)
  const what = s.change
    ? `Changed “${m.text}” to “${s.change.to}” on the Memory page`
    : `Deleted “${m.text}” on the Memory page`
  return r.statusCode === 200
    ? { ok: true, what }
    : { ok: false, what: `**${what}: the window answered ${r.statusCode}:** ${r.body}` }
}
