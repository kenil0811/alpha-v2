// Whoever runs a hosted Alpha in this space (docs/rules.md, A10): the way in, which only the machine can
// ask for, and from looking to making changes. They leave by signing out (session.ts).
import { z } from 'zod'
import { isSpaceName } from '../../door/names.ts'
import { Refused } from '../../world/kinds.ts'
import type { Ctx } from '../ctx.ts'
import { cookieIn, cookieOf, sessionCookie } from './session.ts'

const HOURS = 12

export function registerVisits(ctx: Ctx): void {
  const { app, world, options, user, visiting } = ctx
  const mine = (req: { headers: { cookie?: string | undefined } }) =>
    cookieIn(req.headers.cookie, cookieOf(options.ports))

  // the machine's own command, with this space's key (release/server/spaces.mjs), and nobody's session
  app.post('/api/visits', async (req) => {
    const machine =
      !!options.token &&
      !!req.headers['x-alpha-cli'] &&
      req.headers['x-alpha-token'] === options.token
    if (!options.space || !machine) throw new Refused('There is nothing here.')
    const b = z
      .object({ space: z.string().refine(isSpaceName), name: z.string().trim().min(1).max(60) })
      .parse(req.body)
    if (b.space === options.space) throw new Refused('This is your own space.')
    return { code: world.visits.invite(b.space, b.name) }
  })
  // the code, spent by the front door as it is given, for this browser's own cookie
  app.post('/api/session/visit', async (req, reply) => {
    const { code } = z.object({ code: z.string().max(200) }).parse(req.body)
    const token = world.visits.enter(code)
    reply.header('set-cookie', sessionCookie(options, req, token, HOURS * 3600))
    return { ok: true }
  })
  app.post('/api/visit', async (req) => {
    const { fixing } = z.object({ fixing: z.boolean() }).parse(req.body)
    if (!visiting()) throw new Refused('You are in your own space.')
    world.visits.fix(mine(req) ?? '', fixing)
    return { ok: true }
  })
}
