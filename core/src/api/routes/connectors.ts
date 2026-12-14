import { existsSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type Connector, chromePath, siteOf } from '@alpha/connector-sdk'
import { z } from 'zod'
import { bridges } from '../../bridge/hub.ts'
import { computerFirst, signInPlace } from '../../bridge/sites.ts'
import {
  type Added,
  addFolder,
  loadConnector,
  removeFolder,
  unpack,
} from '../../connectors/discover.ts'
import { called, offersOf } from '../../connectors/keeping.ts'
import { isRemote } from '../../connectors/process.ts'
import { SIGNED_OUT } from '../../connectors/service.ts'
import { PlainPlatform } from '../../platform/index.ts'
import { FOLDERS } from '../../signing.ts'
import { ownerOf } from '../../world/connections.ts'
import { Refused } from '../../world/kinds.ts'
import { connectionAbout } from '../connection-about.ts'
import { connectionViews } from '../connection-view.ts'
import type { Ctx } from '../ctx.ts'
import type { ConnectionAboutView, ConnectorsView } from '../types.ts'
import { signInApps } from './signin.ts'

export function registerConnectors(ctx: Ctx): void {
  const { app, world, engine, user, options, person, live, connectorOf, asPerson } = ctx

  // a site its person signs in to themselves, and whether a computer of theirs comes first
  const siteIn = (c: Connector) => {
    if (c.manifest.auth !== 'browser' || !c.manifest.signIn) return {}
    const site = siteOf(new URL(c.manifest.signIn).host)
    const mine = engine.hands?.browser().as(user.id)
    const first = !!mine && computerFirst(world, mine, user.id, site, !chromePath())
    return { site, ...(first ? { needsComputer: true } : {}) }
  }
  const developer = () => options.data?.install().developer ?? false
  const signIn = engine.connectors?.signIn
  app.get('/api/connectors', async (): Promise<ConnectorsView> => {
    const view = connectionViews(ctx)
    return {
      connectors: (engine.connectors?.known() ?? []).map((c) => ({
        name: c.manifest.name,
        title: c.manifest.title,
        auth: c.manifest.auth,
        icon: c.manifest.icon ?? 'plug',
        account: c.manifest.account,
        ...(c.manifest.secret ? { secret: c.manifest.secret } : {}),
        ...(c.manifest.system ? { system: c.manifest.system } : {}),
        ...(c.manifest.setup ? { setup: c.manifest.setup } : {}),
        ...(c.manifest.warning ? { warning: c.manifest.warning } : {}),
        // one that says nothing of it (a connector added before it could) names what it can keep
        can: c.manifest.can ?? offersOf(c).map(called),
        ...(c.manifest.asks ? { asks: c.manifest.asks } : {}),
        ...(c.manifest.never ? { never: c.manifest.never } : {}),
        ...siteIn(c),
        ...(engine.connectors?.onComputer(c) ? { onComputer: true } : {}),
        ...(c.manifest.oauth && signIn
          ? {
              signsInWith: {
                provider: c.manifest.oauth.provider,
                title: signIn.provider(c.manifest.oauth.provider).title,
              },
            }
          : {}),
      })),
      connections: world.connections.list().map(view),
      added: options.connectorsDir
        ? (engine.connectors?.known() ?? [])
            .filter((c) => existsSync(join(options.connectorsDir ?? '', c.manifest.name)))
            .map((c) => c.manifest.name)
        : [],
      // the words alone: the system's own error stays in the core's log
      failed: (options.failedConnectors ?? []).map(({ folder, why }) => ({ folder, why })),
      signInApps: signInApps(ctx),
    }
  })

  // what the panel of something connected says of it: its connections, and the site signed in to
  app.get('/api/connections/about', async (req): Promise<ConnectionAboutView> => {
    const { ids, site } = z
      .object({ ids: z.string().default(''), site: z.string().optional() })
      .parse(req.query ?? {})
    return connectionAbout(ctx, ids.split(',').filter(Boolean), site ?? null)
  })

  // A host the person allows a connection to reach, from a refusal beside it: only for a connector
  // that reads sites they choose.
  app.post('/api/connections/:id/allow', async (req) => {
    const { id } = req.params as { id: string }
    const { host } = z
      .object({ host: z.string().regex(/^[a-z0-9.-]+(:\d{1,5})?$/i) })
      .parse(req.body)
    const k = world.connections.get(id)
    if (!k) throw new Refused('That connection is not there.')
    if (!engine.connectors?.find(k.connector)?.manifest.chosenSites)
      throw new Refused('This connector reaches only the hosts it names.')
    world.connections.approve(id, host, asPerson)
    live()
    return { ok: true }
  })

  // A connector added without a restart: from a folder, from a pack sent as a
  // file, or one of the packs that came with the release; it lands in Alpha's own connectors/
  // and joins the loaded set, with a journal line. Removed again when nothing is connected
  // through it; its folder goes with it.
  const addConnector = async (fn: () => Promise<Added> | Added) => {
    const service = engine.connectors
    if (!service || !options.connectorsDir)
      throw new Refused('Connectors cannot be added in this core.')
    const { name, dir, was } = await fn()
    // a newer one of a connector added before takes its place, its connections going on with it
    const old = !was
      ? []
      : service.known().filter((c) => isRemote(c) && c.remote.process.entry.startsWith(`${dir}/`))
    let loaded: Connector[]
    try {
      loaded = await loadConnector(
        dir,
        service
          .known()
          .filter((c) => !old.includes(c))
          .map((c) => c.manifest.name),
      )
      const gone = old.find(
        (c) =>
          !loaded.some((x) => x.manifest.name === c.manifest.name) &&
          world.connections.list().some((k) => k.connector === c.manifest.name),
      )
      if (gone) throw new Refused(`it no longer holds ${gone.manifest.title}, which is connected`)
    } catch (err) {
      rmSync(dir, { recursive: true, force: true })
      if (was) renameSync(was, dir)
      throw new Refused(
        `That is not a connector Alpha can load: ${err instanceof Error ? err.message : String(err)}`,
      )
    }
    for (const c of old) service.drop(c.manifest.name, true)
    if (was) rmSync(was, { recursive: true, force: true })
    for (const c of loaded) service.add(c)
    const titles = loaded.map((c) => c.manifest.title).join(' and ')
    world.line({
      actor: person,
      kind: 'connector_added',
      words: `${was ? 'Updated' : 'Added'} the connector ${titles}.`,
      data: { name, connectors: loaded.map((c) => c.manifest.name) },
      user: user.id,
    })
    live()
    return { name, title: titles }
  }
  app.post('/api/connectors', async (req) => {
    const { folder } = z.object({ folder: z.string().trim().min(1) }).parse(req.body)
    if (!developer()) throw new Refused(FOLDERS)
    return addConnector(() => addFolder(folder, options.connectorsDir ?? ''))
  })
  app.post('/api/connectors/pack', async (req) => {
    const name = decodeURIComponent(
      String(req.headers['x-file-name'] ?? 'connector.alphaconnector'),
    )
    const dir = mkdtempSync(join(tmpdir(), 'alpha-connector-'))
    try {
      const file = join(dir, name.replace(/[^\w.-]/g, '_'))
      writeFileSync(file, req.body as Buffer)
      return await addConnector(() => unpack(file, options.connectorsDir ?? ''))
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
  app.delete('/api/connectors/:name', async (req) => {
    const { name } = z.object({ name: z.string() }).parse(req.params)
    const service = engine.connectors
    if (!service || !options.connectorsDir)
      throw new Refused('Connectors cannot be removed in this core.')
    if (!existsSync(join(options.connectorsDir, name)))
      throw new Refused(
        'Only a connector that was added can be removed; the ones Alpha ships stay.',
      )
    const c = service.drop(name)
    removeFolder(options.connectorsDir, name)
    world.line({
      actor: person,
      kind: 'connector_removed',
      words: `Removed the connector ${c.manifest.title}.`,
      data: { name },
      user: user.id,
    })
    live()
    return { ok: true }
  })

  // The person connects in Alpha's own form: the secret goes to the Keychain, never the world.
  app.post('/api/connections', async (req) => {
    const b = z
      .object({
        connector: z.string(),
        account: z.string().trim().min(1),
        secret: z.string().optional(),
        settingUp: z.boolean().default(false), // Set up Alpha's: what it reads is kept (rules D22)
      })
      .parse(req.body)
    // a secret the person signs in with never reaches a journal line
    if (b.secret) world.keepOut(b.secret)
    const known = connectorOf(b.connector)
    if (known.manifest.auth === 'oauth') {
      if (!signIn) throw new Refused('Signing in is not set up in this core.')
      signIn.ready(known)
    }
    const c = await engine.connect(user, b.connector, b.account, b.secret ?? null, b.settingUp)
    return { id: c.id, state: c.state }
  })

  app.delete('/api/connections/:id', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    await engine.disconnect(user, id)
    return { ok: true }
  })

  // A connection read as the person (LinkedIn): its site opens in its own window of Google Chrome,
  // where they sign in themselves; when they quit it, the connection is read. On a server, whose
  // reads the site refuses, that window opens on the person's own computer, through Alpha Bridge.
  app.post('/api/connections/:id/sign-in', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const conn = world.connections.get(id)
    if (!conn) throw new Refused('That connection is not there.')
    const c = connectorOf(conn.connector)
    // signed in as the person: the provider's own page, in their own browser;
    // the window opens it where the core could not
    if (c.manifest.auth === 'oauth') {
      if (!signIn) throw new Refused('Signing in is not set up in this core.')
      const at = signIn.start(conn, c)
      // one its person disconnected is connected again by signing in: no longer paused
      if (conn.state === 'paused' && conn.health === SIGNED_OUT)
        world.connections.setState(
          id,
          'needs_sign_in',
          'Sign in to finish connecting.',
          `Connecting ${c.manifest.title} again for ${conn.account}.`,
          asPerson,
        )
      return { url: at, opened: (options.platform ?? new PlainPlatform()).openLink(at) }
    }
    const url = c.manifest.signIn
    if (c.manifest.auth !== 'browser' || !url)
      throw new Refused(`${c.manifest.title} is not signed in to in a browser.`)
    const hands = engine.hands
    if (!hands) throw new Refused('Alpha has no browser here.')
    const who = hands.browser().as(ownerOf(conn))
    const site = siteOf(new URL(url).host)
    const place = signInPlace(world, who, user.id, site, !chromePath())
    if ('refused' in place) throw new Refused(place.refused)
    if ('here' in place && !chromePath())
      throw new Refused('Signing in to a site needs Google Chrome on this Mac.')
    const pc = 'computer' in place ? place.computer : null
    // the computer acts only for its own person, and the sign-in is this connection's owner's
    if (pc && ownerOf(conn) !== user.id)
      throw new Refused(`Only the person who connected ${conn.account} signs in to it.`)
    void (async () => {
      await (pc ? bridges.signInSite(pc.id, site, url) : who.signIn(url))
      await engine.sync(user, id).catch(() => undefined)
      live()
    })().catch((err) => {
      if (pc)
        world.line({
          actor: person,
          kind: 'error',
          words: `Signing in to ${site} on ${pc.name} did not finish: ${err instanceof Error ? err.message : String(err)}`,
          data: { site, connection: id },
          user: user.id,
        })
      live()
    })
    return { opened: true, ...(pc ? { on: pc.name } : {}) }
  })
}
