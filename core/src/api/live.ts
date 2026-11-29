// A site's sign-in on a server: the live picture of its browser, over one websocket. Frames go to
// the person's window, what they click and type comes back, and when the page that asked opens
// without a sign-in the card is answered and whatever met it carries on.
import { LIVE_SIZE, type LiveBrowser, type LiveInput, siteOf } from '@alpha/connector-sdk'
import type { WebSocket } from '@fastify/websocket'
import { z } from 'zod'
import { config } from '../config.ts'
import type { Engine } from '../engine/engine.ts'
import { automations } from '../modules/automations.ts'
import type { User, World } from '../world/world.ts'
import { framesTo } from './frames.ts'

const Point = { x: z.number(), y: z.number() }
const Sent = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('done') }),
  z.object({
    kind: z.enum(['move', 'down', 'up']),
    ...Point,
    button: z.enum(['left', 'right', 'middle']).optional(),
    held: z.array(z.string().max(12)).max(4).optional(),
    count: z.number().int().min(1).max(3).optional(),
  }),
  z.object({ kind: z.literal('wheel'), ...Point, dx: z.number(), dy: z.number() }),
  z.object({ kind: z.enum(['keydown', 'keyup']), key: z.string().max(40) }),
  z.object({ kind: z.literal('paste'), text: z.string().max(4000) }),
  z.object({ kind: z.literal('drawn') }),
])

export function liveSignIn(
  socket: WebSocket,
  id: string,
  world: World,
  engine: Engine,
  user: User,
): void {
  const say = (m: object) => {
    if (socket.readyState === 1) socket.send(JSON.stringify(m))
  }
  const refuse = (problem: string) => {
    say({ problem })
    socket.close()
  }
  const card = world.cards.get(id)
  const input = (card?.call?.input ?? {}) as { url?: string; automation?: string | null }
  const hands = engine.hands
  if (card?.state !== 'waiting' || card.call?.tool !== 'site_sign_in' || !input.url) {
    refuse('That sign-in is not waiting.')
    return
  }
  if (card.user && card.user !== user.id) {
    refuse('That sign-in is someone else’s.')
    return
  }
  if (!hands) {
    refuse('Alpha has no browser here.')
    return
  }
  const url = input.url
  // the browser as the person the card is for: their profile for this site
  const browser = hands.browser().as(card.user ?? user.id)
  let live: LiveBrowser | null = null
  let gone = false
  let finished = false
  const frames = framesTo(socket)
  const finish = () => {
    if (finished) return
    finished = true
    browser.markSignedIn(url)
    world.cards.answer(id, 'Sign in', { kind: 'person', id: user.id })
    say({ done: true })
    socket.close()
    const automation = automations(world).find((a) => a.id === input.automation)
    if (automation)
      void hands.runner
        .runAutomation(automation, { user: user.id, turn: null })
        .catch(() => undefined)
    engine.events.emit('event', { type: 'lines', user: user.id })
  }
  socket.on('message', (raw: Buffer) => {
    let sent: z.infer<typeof Sent>
    try {
      sent = Sent.parse(JSON.parse(raw.toString()))
    } catch {
      return
    }
    if (sent.kind === 'done') finish()
    else if (sent.kind === 'drawn') frames.drawn()
    else void live?.input(sent as LiveInput).catch(() => undefined)
  })
  socket.on('close', () => {
    gone = true
    void live?.close()
    if (!finished) failedHere()
  })
  // closed without the person in: once this has happened enough times for the site, it is signed
  // in to on their own computer from now on, said once (the Bridge, step 4)
  const failedHere = () => {
    const site = siteOf(new URL(url).host)
    if (browser.signInFailed(site) < config.sites().server_sign_in_tries) return
    browser.moveToComputer(site)
    world.line({
      actor: { kind: 'system' },
      kind: 'shaped',
      words: `${site} did not let you sign in on Alpha's server: from now on you sign in to it on your own computer, through Alpha Bridge, and agents work on it there.`,
      data: { site },
      user: card.user ?? user.id,
    })
    engine.events.emit('event', { type: 'lines', user: user.id })
  }
  void (async () => {
    try {
      live = await browser.openLive(url)
      say({ size: LIVE_SIZE })
      await live.start(frames.send, finish)
      say({ tells: live.tells === true })
      if (gone) await live.close()
    } catch (err) {
      refuse(err instanceof Error ? err.message : 'The site did not open.')
    }
  })()
}
