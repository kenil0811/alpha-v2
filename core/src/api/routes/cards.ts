import { chromePath, siteOf } from '@alpha/connector-sdk'
import { z } from 'zod'
import { bridges } from '../../bridge/hub.ts'
import { signInPlace } from '../../bridge/sites.ts'
import { readSignedIn } from '../../connectors/computers.ts'
import {
  applyShape,
  describeShape,
  MAINTAINED_SHAPE,
  type ShapeAction,
} from '../../engine/tools/index.ts'
import { automations } from '../../modules/automations.ts'
import { CHECK_BROKE } from '../../modules/checks.ts'
import { DRAFT } from '../../modules/drafts.ts'
import { keep } from '../../modules/keep.ts'
import { installedKits, recordChange } from '../../modules/kits/index.ts'
import { type Part, setPart } from '../../modules/parts.ts'
import { againOn } from '../../modules/runs/alone.ts'
import { RUN_AGAIN } from '../../modules/runs/index.ts'
import { JOB_FAILED } from '../../scheduler/scheduler.ts'
import { Refused } from '../../world/kinds.ts'
import { READ_BY_SHAPE } from '../../world/reads.ts'
import { type Redo, redo } from '../../world/shape/index.ts'
import { TAB_NEEDS } from '../../world/tabs/needs.ts'
import { isHost } from '../../world/visits.ts'
import type { Ctx } from '../ctx.ts'
import { whyNot } from '../drawn-answers.ts'
import type { CardView } from '../types.ts'

export function registerCards(ctx: Ctx): void {
  const { app, world, engine, user, person, live, asPerson } = ctx
  const { cardOut } = ctx.views

  // A card on its own page: the card the stream shows, answered there by the
  // routes below; one not there, or another person's, is not there.
  // A card raised for one person is theirs alone, by every way of acting on it (rule A6).
  app.addHook('preHandler', async (req, reply) => {
    if (!(req.routeOptions?.url ?? '').startsWith('/api/cards/:id')) return
    const c = world.cards.get((req.params as { id: string }).id)
    if (c?.user && c.user !== user.id)
      return reply.code(404).send({ problem: 'That card is not there.' })
    // whoever runs a hosted Alpha, in someone's space, answers only what their own asking put to them
    if (c && !c.user && isHost(user.id) && req.method !== 'GET')
      return reply.code(409).send({ problem: `That is for ${world.owner().name} to answer.` })
  })

  // Cleared off the person's Home, or put back (its Undo): nothing is answered, and what waits still
  // waits where it is answered.
  app.post('/api/cards/clear', async (req) => {
    const { ids, on } = z
      .object({ ids: z.array(z.string()).min(1).max(500), on: z.boolean().default(true) })
      .parse(req.body)
    const mine = ids.filter((id) => {
      const c = world.cards.get(id)
      return c?.state === 'waiting' && (!c.user || c.user === user.id) && cardOut(c).home
    })
    world.cards.clear(mine, on)
    live()
    return { cleared: mine.length }
  })

  app.get('/api/cards/:id', async (req, reply): Promise<CardView | undefined> => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const c = world.cards.get(id)
    if (!c || (c.user && c.user !== user.id))
      return reply.code(404).send({ problem: 'That card is not there.' })
    return cardOut(c)
  })

  // An automation's rows on a card: the person's choice on some, or on every one not yet decided.
  app.post('/api/cards/:id/rows', async (req): Promise<CardView | null> => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const { rows, value } = z
      .object({ rows: z.union([z.array(z.string()).min(1), z.literal('rest')]), value: z.string() })
      .parse(req.body)
    const reviews = engine.hands?.runner?.reviews
    if (!reviews) throw new Refused('Automations are not set up in this core.')
    reviews.choose(id, rows, value, asPerson)
    live()
    const c = world.cards.get(id)
    // lines an agent put to the person in its chat: once all are decided, it carries on (rules P2)
    if (c && c.state !== 'waiting' && c.turn && c.agent) engine.desk(user, c.agent).cardAnswered(c)
    return c ? cardOut(c) : null
  })
  // An automation's draft: sent as it is or as the person changed it (with Always when offered), or
  // held with a reason.
  app.post('/api/cards/:id/send', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const body = z
      .object({
        message: z
          .object({
            to: z.string(),
            cc: z.string().optional(),
            subject: z.string(),
            body: z.string(),
          })
          .nullable()
          .optional(),
        always: z.boolean().optional(),
      })
      .parse(req.body ?? {})
    const drafts = engine.hands?.drafts
    if (!drafts) throw new Refused('Drafts are not set up in this core.')
    const m = body.message
    const message = m
      ? { to: m.to, subject: m.subject, body: m.body, ...(m.cc ? { cc: m.cc } : {}) }
      : null
    const out = await drafts.send(id, message, user, body.always ?? false)
    live()
    return cardOut(out)
  })
  app.post('/api/cards/:id/hold', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const { reason, words } = z
      .object({ reason: z.string(), words: z.string().max(400).default('') })
      .parse(req.body ?? {})
    const drafts = engine.hands?.drafts
    if (!drafts) throw new Refused('Drafts are not set up in this core.')
    const out = drafts.hold(id, reason, words, user)
    live()
    return cardOut(out)
  })
  // A file from the mail: filed on the row the person settled on, as its kind (Replace takes the
  // row's other file of that kind off), or declined with their reason.
  app.post('/api/cards/:id/file', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const body = z
      .object({
        row: z.string().nullable(),
        kind: z.string().nullable(),
        replace: z.boolean().optional(),
        always: z.boolean().optional(),
      })
      .parse(req.body)
    const intake = engine.hands?.intake
    if (!intake) throw new Refused('Files from the mail are not on here.')
    const out = intake.file(id, body, user)
    live()
    return cardOut(out)
  })
  app.post('/api/cards/:id/decline', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const { reason } = z.object({ reason: z.string().max(400).default('') }).parse(req.body ?? {})
    const intake = engine.hands?.intake
    if (!intake) throw new Refused('Files from the mail are not on here.')
    const out = intake.decline(id, reason.trim(), user)
    live()
    return cardOut(out)
  })

  app.post('/api/cards/:id', async (req, reply) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const { answer, always } = z
      .object({ answer: z.string().min(1), always: z.boolean().optional() })
      .parse(req.body)
    try {
      const c = world.cards.get(id)
      // a form's answers: their yes waits until each is one the form takes (rules W18)
      const not = c?.state === 'waiting' ? whyNot(world, c, answer) : null
      if (not) throw new Refused(not)
      if (c?.call?.tool === DRAFT) return cardOut(await engine.answerDraft(user, id, answer))
      // a background job that stopped working: said, and read; it closes by itself when it works
      if (c?.call?.tool === JOB_FAILED) {
        const out = world.cards.answer(id, answer, person)
        live()
        return cardOut(out)
      }
      // an automation that did not finish: one more run now, or left as if it had run
      if (c?.call?.tool === RUN_AGAIN && engine.hands?.runner) {
        const runner = engine.hands.runner
        const input = c.call.input as {
          automation: string
          cursor: string | null
          row?: string
          run?: string
        }
        const { row, run } = input
        if (answer === c.options[0])
          void (
            row && run
              ? againOn(runner, input.automation, row, run, { user: user.id, turn: null })
              : runner.retry(input.automation, { user: user.id, turn: null })
          ).catch(() => undefined)
        else if (!row) runner.leave(input.automation, input.cursor)
        const out = world.cards.answer(id, answer, person)
        live()
        return cardOut(out)
      }
      // a tab that lacks what it relies on (tabs step 6), or a check a change outside a chat broke
      // (rules D21): Ask Alpha to fix it is the ask, in the card's words, to the Chief of staff;
      // Leave it leaves it
      if (c?.call?.tool === TAB_NEEDS || c?.call?.tool === CHECK_BROKE) {
        const m = c.module ? world.shape.module(c.module) : undefined
        const turn =
          answer === c.options[0]
            ? engine.say(
                user,
                `Fix this: ${c.words}${c.detail ? `\n${c.detail}` : ''}`,
                m ? { id: m.id, name: m.name } : null,
              )
            : null
        const out = world.cards.answer(
          id,
          answer,
          person,
          turn ? 'Asked Alpha to fix it.' : 'Left as it is.',
        )
        live()
        return cardOut(out)
      }
      // a change another module's scripts read: done now anyway, or left as it was (world/reads.ts)
      if (c?.call?.tool === READ_BY_SHAPE) {
        const r = c.call.input as unknown as Redo
        if (answer === c.options[0]) {
          const said = redo(world.shape, r, { actor: person, user: user.id, anyway: true })
          const out = world.cards.answer(id, answer, person, `Done now: ${said}`)
          live()
          return cardOut(out)
        }
        const out = world.cards.answer(id, answer, person, 'Left as it was.')
        live()
        return cardOut(out)
      }
      // a maintained kit's shape change: asked of the maintainer as a drafted email, or done now
      // and counted as a change of the person's they have not seen. Asked by any door (M4), as the
      // change to make again, or on an older card by Alpha's tool
      if (c?.call?.tool === MAINTAINED_SHAPE && c.module) {
        const input = (c.call.input ?? {}) as Record<string, unknown>
        const r = 'method' in input ? (input as unknown as Redo) : null
        const a = input as unknown as ShapeAction
        const kit = installedKits(world).find((k) => k.module === c.module)
        const m = world.shape.module(c.module)
        if (!kit?.maintainer || !m) throw new Refused('That kit is not maintained any more.')
        const change = r ? r.words : describeShape(a)
        const words = `${change[0]?.toUpperCase() ?? ''}${change.slice(1)}`
        if (answer === c.options[1]) {
          const anyway = { actor: person, user: user.id, anyway: true }
          const said = !r
            ? applyShape(world, a, anyway)
            : r.method === 'keep'
              ? await keep(world, m, r.args[1], r.args[2], anyway)
              : r.method === 'setPart'
                ? await setPart(world, m, r.args[1] as Part, r.args[3], r.args[2], anyway)
                : redo(world.shape, r, anyway)
          recordChange(world, m.id, words, a, user.id)
          const out = world.cards.answer(id, answer, person, `Done now: ${said}`)
          live()
          return cardOut(out)
        }
        const drafts = engine.hands?.drafts
        if (drafts)
          await drafts.propose(
            {
              automation: 'Alpha',
              module: m.id,
              kind: 'request to the maintainer',
              key: null,
              connector: null,
              message: {
                to: kit.maintainer.address,
                subject: `A change to ${kit.kit} asked from Alpha`,
                body: `${words}.\n\nAsked in ${m.name} (${kit.kit} ${kit.version}) on ${new Date().toDateString()}.`,
              },
              about: null,
              note: `For ${kit.maintainer.name} to put in the kit's next version.`,
            },
            null,
          )
        else
          world.line({
            actor: person,
            kind: 'noted',
            words: `To ask ${kit.maintainer.name} (${kit.maintainer.address}): ${words}.`,
            user: user.id,
            module: m.id,
          })
        const out = world.cards.answer(
          id,
          answer,
          person,
          `Asked ${kit.maintainer.name}: ${words}.`,
        )
        live()
        return cardOut(out)
      }
      return cardOut(engine.answer(user, id, answer, always ?? false))
    } catch (err) {
      if (err instanceof Refused) return reply.code(409).send({ problem: err.message })
      throw err
    }
  })

  app.post('/api/cards/:id/merge-same', async (req): Promise<CardView | null> => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    world.people.mergeSamePlace(id, asPerson)
    live()
    const c = world.cards.get(id)
    return c ? cardOut(c) : null
  })

  // A site's sign-in: it opens in the person's own Google Chrome on this Mac, they sign in there
  // themselves, and when they quit that Chrome the card is answered and the automation that met the
  // sign-in runs again.
  app.post('/api/cards/:id/sign-in', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const card = world.cards.get(id)
    const input = (card?.call?.input ?? {}) as { url?: string; automation?: string | null }
    if (card?.state !== 'waiting' || card.call?.tool !== 'site_sign_in' || !input.url)
      throw new Refused('That sign-in is not waiting.')
    const hands = engine.hands
    if (!hands) throw new Refused('Alpha has no browser here.')
    const url = input.url
    const who = card.user ?? user.id
    const site = siteOf(new URL(url).host)
    const done = async () => {
      world.cards.answer(id, 'Sign in', { kind: 'person', id: user.id })
      const automation = automations(world).find((a) => a.id === input.automation)
      if (engine.connectors) void readSignedIn(engine.connectors, world, who, site).then(live, live)
      if (automation) await hands.runner.runAutomation(automation, { user: user.id, turn: null })
      engine.events.emit('event', { type: 'lines', user: user.id })
    }
    // a site that refuses a server: in its own window on the person's computer, where they close
    // it once signed in (the Bridge then lends it); the card says what is missing otherwise
    const place = signInPlace(world, hands.browser().as(who), who, site, !chromePath())
    if ('refused' in place) throw new Refused(place.refused)
    if ('computer' in place) {
      const pc = place.computer
      void bridges
        .signInSite(pc.id, site, url)
        .then(done)
        .catch((err) => {
          world.line({
            actor: { kind: 'person', id: user.id },
            kind: 'error',
            words: `Signing in to ${site} on ${pc.name} did not finish: ${err instanceof Error ? err.message : String(err)}`,
            data: { site },
            user: user.id,
          })
          engine.events.emit('event', { type: 'lines', user: user.id })
        })
      return { opened: true, on: pc.name }
    }
    // a server has no screen: the window shows a live picture of its browser instead
    if (!chromePath()) return { live: true }
    void (async () => {
      await hands.browser().as(who).signIn(url)
      await done()
    })().catch(() => undefined)
    return { opened: true }
  })
}
