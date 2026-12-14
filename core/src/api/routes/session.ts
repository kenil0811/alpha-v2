// Signing in to Alpha: the page's own routes, reached without a session,
// and Settings › Members for the owner. A session is an HttpOnly cookie; a link to set a password
// is shown to the owner once, to pass on. Only an Alpha told to (sign_in in alpha.yaml) asks.
import { z } from 'zod'
import { ownPart, saidFor } from '../../door/names.ts'
import { Refused } from '../../world/kinds.ts'
import { markChapter } from '../../world/story.ts'
import { workspaceName, workspacePictureData } from '../../world/workspace.ts'
import type { Ctx } from '../ctx.ts'
import type { ServerOptions } from '../server.ts'
import { PROMISES } from '../story-screens.ts'

// The session cookie's name. Browsers keep cookies by host, not port, so a second Alpha on the
// same machine's address (its own port) keeps its own, or signing in to one signs out of the other.
export const cookieOf = (ports: number[] | undefined): string => {
  const port = ports?.[0]
  return port && port !== 4700 ? `alpha_session_${port}` : 'alpha_session'
}
export const SESSION_PATHS = new Set([
  '/api/session',
  '/api/session/link',
  '/api/session/microsoft',
  '/api/session/visit', // proved by its one-time code (routes/visits.ts)
])

// a cookie's value from the request's header, by its name
export function cookieIn(header: string | undefined, name: string): string | undefined {
  for (const part of (header ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === name) return decodeURIComponent(v.join('='))
  }
  return undefined
}

// The cookie a session is kept in, as every way in writes it.
export const sessionCookie = (
  options: ServerOptions,
  req: { protocol: string },
  value: string,
  maxAge: number,
) =>
  `${cookieOf(options.ports)}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${
    req.protocol === 'https' || options.publicAddress ? '; Secure' : ''
  }`

export function registerSession(ctx: Ctx): void {
  const { app, world, engine, user, options, asPerson } = ctx
  const days = options.signIn?.days ?? 30
  const signsIn = engine.connectors?.signIn
  const microsoft = () => !!signsIn?.app('microsoft')

  const cookie = (req: { protocol: string }, value: string, maxAge: number) =>
    sessionCookie(options, req, value, maxAge)
  const keep = (req: { protocol: string }, token: string) => cookie(req, token, days * 86_400)
  const owner = () => {
    if (user.role !== 'owner') throw new Refused('Only the owner can do that.')
  }
  const linkFor = (
    req: { protocol: string; headers: { host?: string | undefined } },
    token: string,
  ) =>
    `${options.publicAddress ?? `${req.protocol}://${req.headers.host}`}/?link=${encodeURIComponent(saidFor(options.space, token))}`

  // what the window needs before it shows anything
  app.get('/api/session', async (req) => {
    if (!options.signIn) return { signIn: false, signedIn: true, microsoft: false }
    const given = cookieIn(req.headers.cookie, cookieOf(options.ports))
    const me = world.accounts.userOf(given) ?? world.visits.of(given)
    return { signIn: true, signedIn: !!me, microsoft: microsoft() }
  })

  app.post('/api/session', async (req, reply) => {
    if (!options.signIn) throw new Refused('This Alpha does not ask anyone to sign in.')
    const b = z
      .object({ email: z.string().max(320), password: z.string().max(1000) })
      .parse(req.body)
    const token = await world.accounts.signIn(b.email, b.password, days)
    reply.header('set-cookie', keep(req, token))
    return { ok: true }
  })

  app.post('/api/session/out', async (req, reply) => {
    const given = cookieIn(req.headers.cookie, cookieOf(options.ports))
    if (!world.visits.leave(given)) world.accounts.signOut(given)
    reply.header('set-cookie', cookie(req, '', 0))
    return { ok: true }
  })

  app.get('/api/session/link', async (req) => {
    const { token: given } = z.object({ token: z.string().max(200) }).parse(req.query)
    const token = ownPart(options.space, given)
    const link = world.accounts.linkFor(token)
    // a member's link opens on Set up Alpha's Welcome to the workspace: its name and picture, who
    // added them, the three promises; choosing a password is its Start (the redesign, member story)
    const owner = world.users().find((u) => u.role === 'owner')
    return {
      link,
      welcome: link?.member
        ? {
            workspace: workspaceName(world.db) ?? `${owner?.name ?? 'The owner'}’s workspace`,
            picture: workspacePictureData(world.db),
            addedBy: owner?.name ?? null,
            promises: PROMISES,
          }
        : null,
    }
  })

  app.post('/api/session/link', async (req, reply) => {
    if (!options.signIn) throw new Refused('This Alpha does not ask anyone to sign in.')
    const b = z
      .object({
        token: z.string().max(200),
        password: z.string().max(1000),
        email: z.string().max(320).optional(),
      })
      .parse(req.body)
    const given = ownPart(options.space, b.token)
    const member = !!world.accounts.linkFor(given)?.member
    const token = await world.accounts.setPassword(given, b.password, b.email ?? null, days)
    // a member's Welcome is gone through as they choose their password
    const who = world.accounts.userOf(token)
    if (member && who) markChapter(world.db, who.id, 'welcome', 'done')
    reply.header('set-cookie', keep(req, token))
    return { ok: true }
  })

  // Your own password, changed in Settings › Members with the current one: the browser it was
  // changed in stays signed in, every other one is signed out.
  app.post('/api/session/password', async (req) => {
    if (!options.signIn) throw new Refused('Signing in is not set up in this Alpha.')
    const b = z
      .object({ current: z.string().max(1000), password: z.string().max(1000) })
      .parse(req.body)
    const token = cookieIn(req.headers.cookie, cookieOf(options.ports))
    const who = world.accounts.userOf(token)
    if (!who) throw new Refused('Sign in first.')
    await world.accounts.changePassword(who.id, b.current, b.password, token)
    return { ok: true }
  })

  // Sign in with Microsoft, where the firm set up its sign-in app: the provider's own page.
  app.get('/api/session/microsoft', async (_req, reply) => {
    if (!options.signIn || !signsIn) throw new Refused('Signing in is not set up in this Alpha.')
    return reply.redirect(signsIn.startPerson('microsoft'))
  })

  // Settings › Members, the owner's.
  app.get('/api/accounts', async () => {
    owner()
    return world.accounts.list()
  })
  app.post('/api/accounts', async (req) => {
    owner()
    if (options.space)
      throw new Refused('This is your own space: each person here has one of their own.')
    const b = z.object({ name: z.string().max(200), email: z.string().max(320) }).parse(req.body)
    const made = world.accounts.add(b.name, b.email, asPerson)
    return { id: made.id, link: linkFor(req, made.link) }
  })
  app.post('/api/accounts/:id/link', async (req) => {
    owner()
    const { id } = z.object({ id: z.string() }).parse(req.params)
    return { link: linkFor(req, world.accounts.newLink(id, asPerson)) }
  })
  app.post('/api/accounts/:id/remove', async (req) => {
    owner()
    const { id } = z.object({ id: z.string() }).parse(req.params)
    world.accounts.remove(id, asPerson)
    return { ok: true }
  })
}
