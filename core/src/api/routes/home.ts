// Home's app cards (ui-rules O4): the apps a person may put on Home and what each one's card holds,
// and putting one on or taking it off. Each person's own; nothing here writes a row.
import { z } from 'zod'
import { homeApps, setHomeApp } from '../../modules/home-apps.ts'
import { Refused } from '../../world/kinds.ts'
import type { Ctx } from '../ctx.ts'

export function registerHome(ctx: Ctx): void {
  const { app, world, engine, user, live } = ctx
  app.get('/api/home/apps', async (req) => {
    const day = z
      .object({ from: z.iso.datetime({ offset: true }), to: z.iso.datetime({ offset: true }) })
      .partial()
      .parse(req.query ?? {})
    return homeApps(
      world,
      engine.connectors,
      user.id,
      day.from && day.to ? { from: day.from, to: day.to } : undefined,
    )
  })
  app.post('/api/home/apps/:table', async (req) => {
    const { table } = z.object({ table: z.string() }).parse(req.params)
    const { on } = z.object({ on: z.boolean() }).parse(req.body)
    if (on && !homeApps(world, engine.connectors, user.id).some((a) => a.table === table))
      throw new Refused('That app has no card for Home.', 'gone')
    setHomeApp(world, user.id, table, on)
    live()
    return { ok: true }
  })
}
