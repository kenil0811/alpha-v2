// A journey's checks on files made from a conversation (Export), read from the world and the
// file's own bytes, never the model's prose: the newest file made for a person holds every row, its
// About sheet first; it opens for them alone through the window's routes (rules F1); which tools
// the turns called; and what Logs says of it.
import { readBack } from '@alpha/connector-files'
import { z } from 'zod'
import { type Made, madeFor } from '../made/store.ts'
import { one } from '../world/db.ts'
import { AS_WINDOW as HEADERS } from './headers.ts'
import { personNamed, type StoryHere } from './story-steps.ts'

type Saw = { check: string; ok: boolean; saw: string }

export const ExportChecks = [
  // the newest file made for a person (the owner, or a member by name): its state, its About sheet
  // first, and the rows on each of its other sheets, in any order
  z.object({
    export: z.object({
      as: z.string().optional(),
      state: z.enum(['making', 'made', 'failed']).default('made'),
      about: z.boolean().optional(),
      sheets: z.array(z.number()).optional(),
    }),
  }),
  // whether the newest file made for anyone opens for this person through the window's own routes:
  // the file, its view, and Files' list
  z.object({ export_opens: z.object({ as: z.string().optional(), opens: z.boolean() }) }),
  // how many calls of a tool the turns made so far, by anyone or by one person; ok: only those that
  // worked (a connector's read the agent called itself, the file tool opening a made file)
  z.object({
    tool_calls: z.object({
      tool: z.string(),
      as: z.string().optional(),
      ok: z.boolean().optional(),
      count: z.number(),
    }),
  }),
  // a Logs line of a kind, its words matching
  z.object({ logged: z.object({ kind: z.string(), matches: z.string() }) }),
] as const

// The newest making for a person, waited for while it is still made (it goes on beside the turn).
async function newest(h: StoryHere, user: string): Promise<Made | undefined> {
  const until = Date.now() + 120_000
  let m = madeFor(h.world.db, user)[0]
  while (m?.state === 'making' && Date.now() < until) {
    await new Promise((r) => setTimeout(r, 500))
    m = madeFor(h.world.db, user)[0]
  }
  return m
}

const multiset = (ns: number[]) => [...ns].sort((a, b) => a - b).join(',')

export async function exportCheck(check: object, h: StoryHere): Promise<Saw | null> {
  const { world } = h
  if ('export' in check) {
    const c = check.export as { as?: string; state: string; about?: boolean; sheets?: number[] }
    const who = personNamed(world, h.owner, c.as)
    const m = await newest(h, who.id)
    const bytes = m?.fileHash ? world.files.bytes(m.fileHash) : null
    const back = bytes ? readBack(bytes) : []
    const about = back[0]?.sheet === 'About'
    const rows = back.filter((s) => s.sheet !== 'About').map((s) => s.rows)
    const ok =
      !!m &&
      m.state === c.state &&
      (c.about === undefined || about === c.about) &&
      (!c.sheets || multiset(rows) === multiset(c.sheets))
    return {
      check: `a file made for ${who.name}: ${c.state}${c.about ? ', its About sheet first' : ''}${c.sheets ? `, sheets of ${c.sheets.join(', ')} rows` : ''}`,
      ok,
      saw: m
        ? `${m.state}${m.problem ? ` (${m.problem})` : ''}: ${back.map((s) => `${s.sheet} ${s.rows}`).join(', ') || 'no file'}`
        : 'nothing made',
    }
  }
  if ('export_opens' in check) {
    const c = check.export_opens as { as?: string; opens: boolean }
    const who = personNamed(world, h.owner, c.as)
    const last = one<{ hash: string }>(
      world.db,
      'SELECT file_hash AS hash FROM made_files WHERE file_hash IS NOT NULL ORDER BY started_at DESC, rowid DESC LIMIT 1',
    )
    if (!last) return { check: `a made file opens for ${who.name}`, ok: false, saw: 'nothing made' }
    const app = h.app(c.as)
    const get = (url: string) => app.inject({ url, headers: HEADERS })
    const file = await get(`/api/files/${last.hash}`)
    const view = await get(`/api/files/${last.hash}/view`)
    const listed = (await get('/api/files')).body.includes(last.hash)
    const opened = [file.statusCode === 200, view.statusCode === 200, listed]
    return {
      check: `the newest made file ${c.opens ? 'opens' : 'does not open'} for ${who.name}`,
      ok: opened.every((o) => o === c.opens),
      saw: `the file ${file.statusCode}, its view ${view.statusCode}, ${listed ? 'listed' : 'not listed'} in Files`,
    }
  }
  if ('tool_calls' in check) {
    const c = check.tool_calls as { tool: string; as?: string; ok?: boolean; count: number }
    const user = c.as ? personNamed(world, h.owner, c.as).id : undefined
    const calls = world
      .lines({ kinds: ['call'], ...(user ? { user } : {}) })
      .filter((l) => l.data.tool === c.tool)
    const worked = new Set(
      world
        .lines({ kinds: ['called'], ...(user ? { user } : {}) })
        .filter((l) => l.data.ok === true)
        .map((l) => String(l.data.call)),
    )
    const n = c.ok ? calls.filter((l) => worked.has(String(l.data.call))).length : calls.length
    return {
      check: `${c.count} ${c.ok ? 'working ' : ''}calls of ${c.tool}${c.as ? ` by ${c.as}` : ''}`,
      ok: n === c.count,
      saw: `${n}: ${calls.map((l) => l.words).join('; ') || 'none'}`,
    }
  }
  if ('logged' in check) {
    const c = check.logged as { kind: string; matches: string }
    const ls = world.lines({ kinds: [c.kind] })
    const re = new RegExp(c.matches)
    return {
      check: `Logs has a ${c.kind} line /${c.matches}/`,
      ok: ls.some((l) => re.test(l.words)),
      saw: ls.map((l) => l.words).join(' | ') || 'none',
    }
  }
  return null
}
