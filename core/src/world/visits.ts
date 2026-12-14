// Whoever runs a hosted Alpha, in the space of someone on it (docs/rules.md, A10; Kenil, 14 Dec: to see
// how a friend uses it, and to put things right for them). They come in by a code the machine asks for
// once it has proved who they are, and are never the person whose space it is: looking, they see what
// that person sees and change nothing; making changes, they act as themselves. What they change is in the
// journal under their name, as every change is, so it can be put back, and is shown to them alone
// (api/activity-view.ts). The model never reads this table (modelsql.ts).
import { createHash, randomBytes } from 'node:crypto'
import { type Db, now, one, run, tx } from './db.ts'
import { Refused } from './kinds.ts'
import type { User } from './world.ts'

const CODE_MS = 60_000 // the code is used at once, by the machine that asked for it
const VISIT_MS = 12 * 3_600_000

const secret = () => randomBytes(32).toString('base64url')
const digest = (s: string) => createHash('sha256').update(s).digest('hex')
const after = (ms: number) => new Date(Date.now() + ms).toISOString()

// Their own person in this space's world, by the name of their own space. They have no account here, so
// they are no member of it: nothing is given to them, and they cannot sign in.
const HOST = 'u_host_'
export const isHost = (user: string | null | undefined): boolean => !!user?.startsWith(HOST)
// A line of the journal that is theirs: what they did, or an agent as they asked. Not shown in the space
// to its person.
export const isHosts = (l: { actor: { id?: string | undefined }; user: string | null }): boolean =>
  isHost(l.actor.id) || isHost(l.user)
export const NOT_HOSTS = `coalesce(actor_id, '') NOT GLOB '${HOST}*' AND coalesce(user_id, '') NOT GLOB '${HOST}*'`
export const MEMBERS = `id NOT GLOB '${HOST}*'`

export interface Visit {
  by: User // whoever runs this Alpha, with what its owner may do
  owner: User // whose space it is
  fixing: boolean // making changes, as themselves; not: looking, as its owner sees it
}

export class Visits {
  private db: Db
  private owner: () => User

  constructor(db: Db, owner: () => User) {
    this.db = db
    this.owner = owner
  }

  // A code to come in with, for whoever runs this Alpha: asked by the machine alone.
  invite(space: string, name: string): string {
    const id = `${HOST}${space}`
    const code = secret()
    tx(this.db, () => {
      run(
        this.db,
        `INSERT INTO users (id, name, role, created_at) VALUES (?, ?, 'member', ?)
         ON CONFLICT (id) DO UPDATE SET name = excluded.name`,
        id,
        name,
        now(),
      )
      run(this.db, 'DELETE FROM visits WHERE came_at IS NULL AND until < ?', now())
      run(
        this.db,
        'INSERT INTO visits (hash, user_id, until) VALUES (?, ?, ?)',
        digest(code),
        id,
        after(CODE_MS),
      )
    })
    return code
  }

  // The code, spent: what their browser holds for this visit.
  enter(code: string): string {
    return tx(this.db, () => {
      const v = one<{ user_id: string; name: string }>(
        this.db,
        `SELECT v.user_id, u.name FROM visits v JOIN users u ON u.id = v.user_id
         WHERE v.hash = ? AND v.came_at IS NULL AND v.until > ?`,
        digest(code),
        now(),
      )
      if (!v) throw new Refused('That way in was used already, or is too old.')
      const token = secret()
      run(
        this.db,
        'UPDATE visits SET hash = ?, came_at = ?, until = ? WHERE hash = ?',
        digest(token),
        now(),
        after(VISIT_MS),
        digest(code),
      )
      return token
    })
  }

  of(token: string | undefined): Visit | null {
    if (!token) return null
    const v = one<{ user_id: string; name: string; fixing: number }>(
      this.db,
      `SELECT v.user_id, u.name, v.fixing FROM visits v JOIN users u ON u.id = v.user_id
       WHERE v.hash = ? AND v.came_at IS NOT NULL AND v.left_at IS NULL AND v.until > ?`,
      digest(token),
      now(),
    )
    if (!v) return null
    return {
      by: { id: v.user_id, name: v.name, role: 'owner' },
      owner: this.owner(),
      fixing: !!v.fixing,
    }
  }

  // From looking to making changes, and back.
  fix(token: string, on: boolean): void {
    tx(this.db, () => {
      const v = this.of(token)
      if (!v || v.fixing === on) return
      run(this.db, 'UPDATE visits SET fixing = ? WHERE hash = ?', on ? 1 : 0, digest(token))
    })
  }

  leave(token: string | undefined): boolean {
    return tx(this.db, () => {
      const v = this.of(token)
      if (!v || !token) return false
      run(this.db, 'UPDATE visits SET left_at = ? WHERE hash = ?', now(), digest(token))
      return true
    })
  }

  // A workflow they run is its person's all the same: what it does is done as that person, and what it
  // asks is put to them.
  ranFor<T extends { user: string | null } | undefined>(who: T): T {
    if (!who || !isHost(who.user)) return who
    return { ...who, user: this.owner().id }
  }
}
