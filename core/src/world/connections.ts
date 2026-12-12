// Connections: one account of one connector each. A connection points at its secret
// in the secret store and never holds it.
import { FIRM } from '@alpha/connector-sdk'
import { all, type Db, newId, now, one, run, tx } from './db.ts'
import { append } from './journal.ts'
import { Refused } from './kinds.ts'
import { actorName, type WriteCtx } from './shape/index.ts'

// waiting: a setup step only the customer can do; health says what, and syncs are not retried
// until Try again
export type ConnectionState = 'connected' | 'needs_sign_in' | 'broken' | 'paused' | 'waiting'

export interface Connection {
  id: string
  connector: string
  account: string
  state: ConnectionState
  health: string | null
  secretRef: string | null
  cursor: string | null
  lastSyncAt: string | null
  lastRows: number | null
  lastNewAt: string | null
  hosts: string[] // what the person approved beyond its connector's own hosts
  madeBy: string // who set it up (person:<id>, system): its owner
  place: string | null // where its sign-in went, as its provider names it (a QuickBooks company)
  computer: string | null // the person's computer it runs on, through the Bridge; none: here
  leftOut: number | null // what its last read left out as on the never-use list (N1)
  createdAt: string // when its person allowed it
  keeps: string[] | null // what of it is kept in Alpha (connectors/keeping.ts); none said: all
}

// Whose sign-ins a connection reads with: the person who set it up, or the firm's.
export const ownerOf = (c: Pick<Connection, 'madeBy'>): string =>
  c.madeBy.startsWith('person:') ? c.madeBy.slice('person:'.length) : FIRM

interface ConnectionRow {
  id: string
  connector: string
  account: string
  state: ConnectionState
  health: string | null
  secret_ref: string | null
  cursor: string | null
  last_sync_at: string | null
  last_rows: number | null
  last_new_at: string | null
  hosts: string
  made_by: string
  place: string | null
  computer: string | null
  left_out: number | null
  created_at: string
  keeps: string | null
}

function toConnection(r: ConnectionRow): Connection {
  return {
    id: r.id,
    connector: r.connector,
    account: r.account,
    state: r.state,
    health: r.health,
    secretRef: r.secret_ref,
    cursor: r.cursor,
    lastSyncAt: r.last_sync_at,
    lastRows: r.last_rows,
    lastNewAt: r.last_new_at,
    hosts: JSON.parse(r.hosts || '[]') as string[],
    madeBy: r.made_by,
    place: r.place ?? null,
    computer: r.computer ?? null,
    leftOut: r.left_out ?? null,
    createdAt: r.created_at,
    keeps: r.keeps ? (JSON.parse(r.keeps) as string[]) : null,
  }
}

export class Connections {
  private db: Db

  constructor(db: Db) {
    this.db = db
  }

  list(): Connection[] {
    return all<ConnectionRow>(this.db, 'SELECT * FROM connections ORDER BY created_at').map(
      toConnection,
    )
  }

  get(id: string): Connection | undefined {
    const r = one<ConnectionRow>(this.db, 'SELECT * FROM connections WHERE id = ?', id)
    return r ? toConnection(r) : undefined
  }

  find(connector: string, account: string): Connection | undefined {
    const r = one<ConnectionRow>(
      this.db,
      'SELECT * FROM connections WHERE connector = ? AND lower(account) = lower(?)',
      connector,
      account,
    )
    return r ? toConnection(r) : undefined
  }

  add(
    connector: string,
    account: string,
    secretRef: string | null,
    title: string,
    ctx: WriteCtx,
  ): Connection {
    if (!account.trim()) throw new Refused('A connection needs its account.')
    return tx(this.db, () => {
      const known = this.find(connector, account)
      if (known) {
        run(
          this.db,
          "UPDATE connections SET state = 'connected', health = NULL, secret_ref = ? WHERE id = ?",
          secretRef,
          known.id,
        )
        append(this.db, {
          actor: ctx.actor,
          kind: 'connected',
          words: `Connected ${title} again for ${account}.`,
          data: { connection: known.id, connector },
          user: ctx.user ?? null,
        })
        return this.get(known.id) as Connection
      }
      const id = newId('k')
      run(
        this.db,
        `INSERT INTO connections (id, connector, account, state, secret_ref, made_by, created_at)
         VALUES (?, ?, ?, 'connected', ?, ?, ?)`,
        id,
        connector,
        account.trim(),
        secretRef,
        actorName(ctx.actor),
        now(),
      )
      append(this.db, {
        actor: ctx.actor,
        kind: 'connected',
        words: `Connected ${title} for ${account.trim()}.`,
        data: { connection: id, connector },
        user: ctx.user ?? null,
      })
      return this.get(id) as Connection
    })
  }

  // What of it is kept from now on. Its last count no longer says how many rows to expect.
  keep(id: string, keeps: string[]): void {
    run(
      this.db,
      'UPDATE connections SET keeps = ?, last_rows = NULL WHERE id = ?',
      JSON.stringify(keeps),
      id,
    )
  }

  // The computer a connection runs on from now on (a folder a computer lends), or none: here.
  runOn(id: string, computer: string | null): void {
    run(this.db, 'UPDATE connections SET computer = ? WHERE id = ?', computer, id)
  }

  // The connections that run on a computer.
  on(computer: string): Connection[] {
    return all<ConnectionRow>(
      this.db,
      'SELECT * FROM connections WHERE computer = ? ORDER BY created_at',
      computer,
    ).map(toConnection)
  }

  setState(
    id: string,
    state: ConnectionState,
    health: string | null,
    words: string,
    ctx: WriteCtx,
  ): void {
    tx(this.db, () => {
      const c = this.get(id)
      if (!c) throw new Refused('That connection is not there.')
      if (c.state === state && c.health === health) return
      run(this.db, 'UPDATE connections SET state = ?, health = ? WHERE id = ?', state, health, id)
      append(this.db, {
        actor: ctx.actor,
        kind: 'connection',
        words,
        data: { connection: id, state, health },
      })
    })
  }

  // A host the person approved for this connection, from a refusal beside it (only a connector
  // that reads sites they choose offers it).
  approve(id: string, host: string, ctx: WriteCtx): void {
    tx(this.db, () => {
      const c = this.get(id)
      if (!c) throw new Refused('That connection is not there.')
      if (c.hosts.includes(host)) return
      run(
        this.db,
        'UPDATE connections SET hosts = ? WHERE id = ?',
        JSON.stringify([...c.hosts, host]),
        id,
      )
      append(this.db, {
        actor: ctx.actor,
        kind: 'connection',
        words: `${actorName(ctx.actor)} allowed ${c.account} to reach ${host}.`,
        data: { connection: id, host },
      })
    })
  }

  setCursor(id: string, cursor: string | null): void {
    run(this.db, 'UPDATE connections SET cursor = ? WHERE id = ?', cursor, id)
  }

  // Where its sign-in went, once the provider named it: set at the first sign-in, the same after.
  setPlace(id: string, place: string): void {
    run(this.db, 'UPDATE connections SET place = ? WHERE id = ?', place, id)
  }

  // After a sync: what it brought and how the connection looks now. A health judgement is only
  // journaled when it changes.
  synced(
    id: string,
    rows: number,
    sawNew: boolean,
    health: string | null,
    ctx: WriteCtx,
    leftOut = 0,
  ): void {
    tx(this.db, () => {
      const c = this.get(id)
      if (!c) return
      const at = now()
      run(
        this.db,
        'UPDATE connections SET last_sync_at = ?, last_rows = ?, last_new_at = coalesce(?, last_new_at), health = ?, left_out = ? WHERE id = ?',
        at,
        rows,
        sawNew ? at : null,
        health,
        leftOut,
        id,
      )
      if (health && health !== c.health)
        append(this.db, {
          actor: ctx.actor,
          kind: 'connection',
          words: health,
          data: { connection: id, health },
        })
    })
  }

  // Disconnecting removes the connection; what it brought in stays in the world, and the journal
  // keeps that it was there.
  remove(id: string, title: string, ctx: WriteCtx): Connection {
    return tx(this.db, () => {
      const c = this.get(id)
      if (!c) throw new Refused('That connection is not there.')
      run(this.db, 'DELETE FROM connections WHERE id = ?', id)
      // what its reads brought goes with it; the rows they made stay
      run(this.db, 'DELETE FROM read_totals WHERE connection_id = ?', id)
      append(this.db, {
        actor: ctx.actor,
        kind: 'disconnected',
        words: `Disconnected ${title} for ${c.account}.`,
        data: { connection: id, connector: c.connector },
        user: ctx.user ?? null,
      })
      return c
    })
  }
}
