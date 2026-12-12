// A person's computers as the connector service holds them (the Bridge): what a computer lends
// becomes a connection that runs there and is theirs; a call or a read through it acts only as its
// person (docs/rules.md, B1); one whose computer is away or paused waits, said on its tile.
import { type BrowserEngine, type Connector, siteOf } from '@alpha/connector-sdk'
import { bridges, type Hands } from '../bridge/hub.ts'
import type { Computer } from '../world/computers.ts'
import { type Connection, ownerOf } from '../world/connections.ts'
import { Refused } from '../world/kinds.ts'
import { settingUp } from '../world/story.ts'
import type { World } from '../world/world.ts'
import { addKeeping } from './keeping.ts'
import { landIn } from './places.ts'
import type { ConnectorService } from './service.ts'

// What a person's computer lends: a connection that runs there and is theirs, checked there and
// read. The computer said it; Alpha never names a folder on a computer (docs/rules.md, B2).
export async function lend(
  service: ConnectorService,
  world: World,
  pc: Computer,
  name: string,
  account: string,
): Promise<Connection> {
  const c = service.find(name)
  if (!c || (c.manifest.runs ?? 'server') === 'server')
    throw new Refused(`${c?.manifest.title ?? name} does not run on a person's computer.`)
  // a lend still on its way when the computer was removed lends nothing
  if (world.computers.get(pc.id)?.removedAt)
    throw new Refused(`${pc.name} was removed, so it lends nothing here.`)
  const known = world.connections.find(name, account)
  if (known && known.computer !== pc.id) {
    // the same person's computer that no longer lends it (paired again, or the old pairing of
    // this one): it follows the computer lending it now; anyone else's, or one still connected
    // and lending it, keeps it
    const other = known.computer ? world.computers.get(known.computer) : undefined
    const theirs = !!other && other.user === pc.user
    if (!theirs || (other && !other.removedAt && bridges.online(other.id)))
      throw new Refused(`This Alpha has ${account} from somewhere else already.`)
    world.connections.runOn(known.id, pc.id)
  }
  // set up as part of Set up Alpha, what it lends is read for that; else it copies nothing yet
  const conn = addKeeping(world, c, account, null, {
    user: pc.user,
    keepAll: settingUp(world.db, pc.user),
  })
  world.connections.runOn(conn.id, pc.id)
  landIn(world, c)
  return service.checkNow(conn.id)
}

// What a computer no longer lends, or what a removed computer lent: paused, kept for the record.
export function unlend(world: World, pc: Computer, conn: Connection, words: string): void {
  if (conn.computer !== pc.id || conn.state === 'paused') return
  world.connections.setState(conn.id, 'paused', words, words, {
    actor: { kind: 'person', id: pc.user },
    user: pc.user,
  })
}

// A connection whose computer is away: no failure and no card, only its tile saying it waits; one
// paused meanwhile (its computer removed) stays paused.
export function waits(world: World, c: Connector, was: Connection): void {
  const conn = world.connections.get(was.id)
  if (!conn || conn.state === 'paused') return
  const name = (conn.computer && world.computers.get(conn.computer)?.name) || 'its computer'
  // paused there by its person, or not connected
  const paused = !!conn.computer && !!bridges.pausedOf(conn.computer)
  world.connections.setState(
    conn.id,
    conn.state === 'broken' ? 'connected' : conn.state,
    paused ? `Paused on ${name}` : `Waiting for ${name}`,
    paused
      ? `${c.manifest.title} for ${conn.account} is paused on ${name}.`
      : `${c.manifest.title} for ${conn.account} waits for ${name}.`,
    { actor: { kind: 'connector', id: c.manifest.name } },
  )
}

// A connection on a person's computer answers only that person: never the firm (asker none) or
// anyone else (docs/rules.md, B1).
export function onlyItsPerson(world: World, conn: Connection, asker: string | null): void {
  const pc = conn.computer ? world.computers.get(conn.computer) : undefined
  if (pc && pc.user !== asker)
    throw new Refused(`That connection runs on ${pc.name}, which acts only for its own person.`)
}

// The computer a connection works on: the one it was lent from; or, for a site read as its person
// (LinkedIn), the one they signed in to that site on, whose Chrome the core's browser then drives.
export function computerOn(
  service: ConnectorService,
  world: World,
  conn: Connection,
): Computer | null {
  if (conn.computer) return world.computers.get(conn.computer) ?? null
  const c = service.find(conn.connector)
  if (c?.manifest.auth !== 'browser' || !c.manifest.signIn) return null
  const at = service
    .call(c, conn, 'read')
    .host.browser?.()
    .computerOf(new URL(c.manifest.signIn).host)
  return at ? (world.computers.get(at) ?? null) : null
}

// A script's read of a site signed in to on a computer is its person's alone (rules B1). One run
// by the clock is the Alpha's owner's, as a script's own page reads are.
export function onlyItsPersonsSite(
  service: ConnectorService,
  world: World,
  conn: Connection,
  asker: string | null,
): void {
  if (conn.computer) return // lent from it: onlyItsPerson holds it
  const pc = computerOn(service, world, conn)
  if (pc && pc.user !== (asker ?? world.owner().id))
    throw new Refused(`That connection runs on ${pc.name}, which acts only for its own person.`)
}

// The person's computer a connector tool's call would run on, by the connection it picks; none
// when it runs here, or when no connection fits (the call itself says so).
export function computerFor(
  service: ConnectorService,
  world: World,
  toolName: string,
  input: Record<string, unknown>,
): Computer | null {
  const t = service.toolOf(toolName)
  if (!t) return null
  try {
    const account = typeof input.account === 'string' ? input.account : undefined
    const conn = service.connectionFor(t.c, account)
    return computerOn(service, world, conn)
  } catch {
    return null
  }
}

// A site its person has just signed in to, wherever they pressed it (the connection itself, Sites,
// a run's card): their connection read as them that was waiting for it is read now.
export function readSignedIn(
  service: ConnectorService,
  world: World,
  user: string,
  site: string,
): Promise<void[]> {
  const waiting = world.connections.list().filter((k) => {
    const c = service.find(k.connector)
    const at = c?.manifest.auth === 'browser' ? c.manifest.signIn : undefined
    return (
      at && siteOf(new URL(at).host) === site && k.state === 'needs_sign_in' && ownerOf(k) === user
    )
  })
  return Promise.all(waiting.map((k) => service.sync(k.id)))
}

// The hub's hands in a core: a computer's lend, unlend and sign out made through the world and
// the connector service, and the window told.
export function handsFor(
  service: ConnectorService,
  world: World,
  notify: () => void,
  browser?: () => BrowserEngine, // the core's browser: a site signed in to on a computer is its
): Hands {
  // a site signed in to on a computer, for its own person only (rules B1)
  const site = (pc: Computer, account: string, on: boolean) => {
    const mine = browser?.().as(pc.user)
    if (!mine) throw new Refused('This Alpha has no browser to work on sites with.')
    if (on) {
      mine.markOnComputer(account, pc.id)
      void readSignedIn(service, world, pc.user, account).then(notify, notify)
    } else void mine.offComputer(account, pc.id)
    notify()
  }
  return {
    notify,
    lend: async (pc, name, account) =>
      name === 'browser' ? site(pc, account, true) : lend(service, world, pc, name, account),
    unlend: (pc, name, account) => {
      if (name === 'browser') return site(pc, account, false)
      const k = world.connections.find(name, account)
      if (k) unlend(world, pc, k, `${pc.name} no longer lends it.`)
    },
    // the readers that come with a plugin switched on here, for the Bridge to offer (rules P1)
    offers: () =>
      service
        .known()
        .filter((c) => c.manifest.plugin && c.manifest.runs === 'computer')
        .map((c) => c.manifest.name),
    sitesOn: (pc) =>
      (browser?.().as(pc.user).sites() ?? [])
        .filter((s) => s.computer === pc.id)
        .map((s) => s.site),
    // signed out on the computer: removed, as by Disconnect on its line in Connections, and what it lent paused
    signedOut: (pc) => {
      if (world.computers.get(pc.id)?.removedAt) return
      world.computers.remove(pc.id, { actor: { kind: 'person', id: pc.user }, user: pc.user })
      for (const k of world.connections.on(pc.id))
        unlend(world, pc, k, `${pc.name} signed out, so this is not read any more.`)
      notify()
    },
    // back again: each connection it holds, or whose site its person signed in to there, that still
    // says it waits is read now, so its words go; a sign-in that ran out waits for the person
    back: (pc) => {
      for (const k of world.connections.list()) {
        if (k.state === 'paused' || !k.health) continue
        if (!k.computer && k.state === 'needs_sign_in' && k.lastSyncAt) continue
        if (computerOn(service, world, k)?.id === pc.id)
          void service.sync(k.id).then(notify, notify)
      }
    },
  }
}
