// Files made from a conversation (Export, files step 3): a making's line as its person sees it,
// Retry, and Delete on a file made for them. Nobody else sees a making or opens its file, the
// owner included (rules F1): to them it is not there.
import { z } from 'zod'
import { againOf, type Made, made } from '../../made/store.ts'
import { Refused } from '../../world/kinds.ts'
import type { Ctx } from '../ctx.ts'
import type { MadeView } from '../types.ts'

export function registerMade(ctx: Ctx): void {
  const { app, world, engine, user, person, live } = ctx

  const mine = (id: string): Made => {
    const m = made(world.db, id)
    if (!m || m.madeFor !== user.id) throw new Refused('That file is not there.', 'gone')
    return m
  }

  const view = (m: Made): MadeView => {
    const f = m.fileHash ? world.files.file(m.fileHash) : undefined
    return {
      id: m.id,
      name: m.name,
      state: m.state,
      progress: m.progress,
      file: f ? { hash: f.hash, name: f.name, size: f.size } : null,
      sheets: m.sheets
        .filter((s) => !s.problem)
        .map((s) => ({ name: s.name, file: s.file, from: s.from, rows: s.rows })),
      missing: m.sheets.flatMap((s) => (s.problem ? [{ name: s.name, why: s.problem }] : [])),
      problem: m.problem,
      rows: m.sheets.reduce((n, s) => n + s.rows, 0),
      again: againOf(world.db, m.id),
      at: m.startedAt,
    }
  }

  app.get('/api/made/:id', async (req): Promise<MadeView> => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    return view(mine(id))
  })

  // Retry: made again in code from what it read, with no model (call 19)
  app.post('/api/made/:id/retry', async (req): Promise<MadeView> => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    mine(id)
    const again = engine.maker.retry(id, user.id)
    live()
    return view(again)
  })

  // Delete on a file made for this person, on their word in its pop-up (call 23)
  app.delete('/api/files/:hash', async (req) => {
    const { hash } = z.object({ hash: z.string() }).parse(req.params)
    if (world.files.madeFor(hash) !== user.id)
      throw new Refused('Only a file made for you is deleted here.')
    world.files.removeMade(hash, user.id, { actor: person, user: user.id })
    live()
    return { ok: true }
  })
}
