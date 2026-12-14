// This Alpha's members as People (A8, call 13 of 10 Dec): each member is one of People, so a tag of
// them and an owner field naming them name the same person. Their entry is found by their name
// when People has exactly one such person, or made in People's own Contacts (their sign-in email
// on it, the owner's own addresses aside, which People never keys); the tie is kept in
// member_people, beside People, so a merge or a rename never loses it.
import { all, one, run } from './db.ts'
import { peoplesContacts } from './shape/parts.ts'
import { isHost } from './visits.ts'
import type { User, World } from './world.ts'

// The people who sign in here: the owner, and every member whose sign-in is not removed.
export function membersOf(world: World): User[] {
  return world
    .users()
    .filter(
      (u) =>
        u.role === 'owner' ||
        !!one(world.db, 'SELECT 1 FROM accounts WHERE user_id = ? AND gone_at IS NULL', u.id),
    )
}

// A member's entry in People, made the first time it is asked for; none when People is not here.
export function personOfMember(world: World, user: string): string | null {
  const tie = one<{ person_id: string }>(
    world.db,
    'SELECT person_id FROM member_people WHERE user_id = ?',
    user,
  )
  if (tie && world.people.row(tie.person_id)) return world.people.root(tie.person_id)
  const u = world.user(user)
  // whoever runs a hosted Alpha, in someone's space: no member of it (rules A10)
  if (!u || isHost(user)) return null
  const named = all<{ id: string }>(
    world.db,
    "SELECT id FROM people WHERE kind = 'person' AND merged_into IS NULL AND lower(name) = lower(?)",
    u.name,
  )
  let id = named.length === 1 ? (named[0] as { id: string }).id : null
  if (!id) {
    const contacts = world.shape.tables().find(peoplesContacts)
    if (!contacts) return null
    const email =
      u.role === 'owner'
        ? null
        : (one<{ email: string | null }>(
            world.db,
            'SELECT email FROM accounts WHERE user_id = ?',
            u.id,
          )?.email ?? null)
    world.records.land(
      contacts.id,
      [{ key: `member:${u.id}`, values: { Name: u.name, ...(email ? { Emails: email } : {}) } }],
      { connector: 'alpha', account: 'members' },
      { actor: { kind: 'system' } },
    )
    const row = world.records.byKey(contacts.id, `member:${u.id}`)
    id = row
      ? (one<{ person_id: string }>(
          world.db,
          `SELECT s.person_id FROM people_sources s JOIN people p ON p.id = s.person_id
           WHERE s.record_id = ? AND p.kind = 'person'`,
          row,
        )?.person_id ?? null)
      : null
    if (!id) return null
  }
  const root = world.people.root(id)
  run(
    world.db,
    'INSERT OR REPLACE INTO member_people (user_id, person_id) VALUES (?, ?)',
    u.id,
    root,
  )
  return root
}

// The member a person of People is, if any.
export function memberOfPerson(world: World, person: string): string | null {
  const root = world.people.row(person) ? world.people.root(person) : person
  for (const u of membersOf(world)) if (personOfMember(world, u.id) === root) return u.id
  return null
}
