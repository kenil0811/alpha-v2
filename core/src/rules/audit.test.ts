// The journal (docs/rules.md, A1 to A5): one line per change, and a chain that a rewritten tail or
// a value changed in the file cannot pass. A2 and A5 are written with Dell's contract.
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { keepDefaults } from '../modules/defaults.ts'
import { lastHash, manifestOf, verify } from '../world/audit.ts'
import { backupDaily } from '../world/backups.ts'
import { run } from '../world/db.ts'
import { personOfMember } from '../world/members.ts'
import { sheetOf } from './drive.ts'
import { rule } from './rule.ts'
import type { RuleWorld } from './world.ts'

// a new row each door adds, in the table it writes
const NEW: Record<string, Record<string, unknown>> = {
  Suppliers: { Name: 'Oat Mill', Email: 'oats@mill.example' },
  Messages: { From: 'ann@example.com', Subject: 'Lunch' },
  Notes: { Line: 'Buy sugar' },
}
// lines that are not a change: what the person said, and a tool's call
const NOT_A_CHANGE = new Set(['said', 'call', 'called'])

const changeLines = (w: RuleWorld, after: number) =>
  w.linesAfter(after).filter((l) => !NOT_A_CHANGE.has(l.kind))

let before = 0
rule('A1', 'one journal line per change, written in the change’s own transaction', {
  acts: ['set', 'add'],
  given: async (w, d) => {
    if (d.by === 'plugin') await w.plugin()
    // an import's sheet is a file the person dropped in before, a change of its own
    if (d.where.some((x) => x.endsWith('/import') || x === 'tool file'))
      sheetOf(w, NEW[w.target(d).table] ?? {})
    before = w.lastLine()
  },
  attempt: (a, act, d, w) => {
    const t = w.target(d)
    if (act === 'set')
      return a.set(t, t.table === 'Messages' ? 'Re: the Harbor deal' : 'billing@harbor.example')
    return a.add(t.table, NEW[t.table] ?? {}, 'new')
  },
  holds: (w) => changeLines(w, before).length === 1,
  cases: {
    'a refused change leaves no line': async (w) => {
      const from = w.lastLine()
      const r = await w.post(`/api/tables/${w.table('Orders').id}/rows`, {
        values: { Item: 'Flour', Quantity: 'forty' },
      })
      if (r.status === 200) throw new Error('The window took “forty” for a quantity.')
      return w.linesAfter(from).length === 0
    },
  },
})

// A daily backup made in a folder of the test's own: what is beside it, and the chain's hash.
async function besideBackup(w: RuleWorld): Promise<{ hash: string | null; beside: string[] }> {
  const dir = mkdtempSync(join(tmpdir(), 'alpha-rules-backups-'))
  try {
    const made = await backupDaily(w.world.db, dir)
    if (!made || !existsSync(made)) throw new Error('No daily backup was made.')
    const beside = readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile() && join(e.parentPath, e.name) !== made)
      .map((e) => readFileSync(join(e.parentPath, e.name), 'utf8'))
    return { hash: lastHash(w.world.db), beside }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

rule('A3', 'the chain’s newest hash is written outside the world every day', {
  cases: {
    'the daily backup’s manifest holds the newest hash': async (w) => {
      const { hash, beside } = await besideBackup(w)
      return hash !== null && beside.some((text) => text.includes(hash))
    },
    'verify finds a journal that does not match its manifest': async (w) => {
      const m = manifestOf(w.world.db, '2026-11-10')
      if (!m) throw new Error('The journal is empty.')
      if (!verify(w.world.db, [m]).ok) throw new Error('The journal should match its manifest.')
      return (
        !verify(w.world.db, [{ ...m, hash: 'another' }]).ok &&
        !verify(w.world.db, [{ ...m, line: m.line + 1000 }]).ok
      )
    },
  },
})

rule(
  'A4',
  'a line that writes rows carries a digest of its values, so verify finds a changed value',
  {
    cases: {
      'a landing’s line carries a digest of what it wrote': async (w) => {
        const landed = w.world.lines({ kinds: ['landed'] }).at(-1)
        return typeof landed?.data.digest === 'string'
      },
      'verify finds a value changed in the file': async (w) => {
        if (!verify(w.world.db).ok)
          throw new Error('The rule world’s chain does not verify to start with.')
        const t = w.table('Suppliers')
        const email = t.fields.find((f) => f.name === 'Email')
        if (!email) throw new Error('Suppliers has no Email.')
        run(
          w.world.db,
          `UPDATE "${t.slug}" SET "${email.slug}" = ? WHERE id = ?`,
          'thief@example.com',
          w.rowOf('Suppliers', 'harbor'),
        )
        if (w.value('Suppliers', w.rowOf('Suppliers', 'harbor'), 'Email') !== 'thief@example.com')
          throw new Error('The value was not changed in the file.')
        return !verify(w.world.db).ok
      },
    },
  },
)

rule(
  'A7',
  'a row’s discussion: each line kept with who said or changed it, and put back by Revert',
  {
    cases: {
      'said, changed, removed and brought back through the window: one line each, with the line as it was and is':
        async (w) => {
          const row = w.world.records.list(w.table('Suppliers').id)[0]?.id ?? ''
          const from = w.lastLine()
          const said = await w.post(`/api/rows/${row}/discussion`, {
            words: 'Do they deliver on Saturdays?',
          })
          const id = String(said.body.id)
          await w.post(`/api/says/${id}`, { words: 'Do they deliver on Sundays?' })
          await w.post(`/api/says/${id}/remove`, {})
          await w.post(`/api/says/${id}/back`, {})
          const ls = w.linesAfter(from)
          return (
            said.status === 200 &&
            ls.map((l) => l.kind).join(' ') ===
              'discussed discussion_changed discussion_removed discussion_back' &&
            ls.every(
              (l) =>
                l.actor.kind === 'person' &&
                Array.isArray(l.data.says) &&
                (l.data.says as { id: string }[])[0]?.id === id,
            ) &&
            w.world.discussion
              .list(row)
              .map((s) => s.words)
              .join() === 'Do they deliver on Sundays?'
          )
        },
      'Revert in Logs puts a changed line back as it was': async (w) => {
        const row = w.world.records.list(w.table('Suppliers').id)[0]?.id ?? ''
        const s = await w.post(`/api/rows/${row}/discussion`, { words: 'First words' })
        const from = w.lastLine()
        await w.post(`/api/says/${String(s.body.id)}`, { words: 'Second words' })
        const changed = w.linesAfter(from)[0]?.id
        const r = await w.post('/api/undo', { line: changed })
        return r.status === 200 && w.world.discussion.list(row)[0]?.words === 'First words'
      },
    },
  },
)

rule(
  'A8',
  'a tag reaches a member of this Alpha, never the one who tagged, and wakes an agent only on a person’s line',
  {
    cases: {
      'a member tagged hears of it under For you; the one who tagged does not; a contact outside is a link only':
        async (w) => {
          await keepDefaults(w.world, { actor: { kind: 'system' } }) // People, where members are
          const row = w.world.records.list(w.table('Suppliers').id)[0]?.id ?? ''
          const owner = w.user.id
          const { id: ann } = w.world.accounts.add('Ann Lee', 'ann@bakery.example', {
            actor: { kind: 'person', id: owner },
            user: owner,
          })
          const p = personOfMember(w.world, ann)
          const me = personOfMember(w.world, owner)
          if (!p || !me) throw new Error('Members are not in People.')
          const said = await w.post(`/api/rows/${row}/discussion`, {
            words: `[@Ann Lee](person:${p}) and [@me](person:${me}), look at this.`,
          })
          return (
            said.status === 200 &&
            w.world.forYou
              .list(ann)
              .map((l) => l.kind)
              .join() === 'tagged' &&
            w.world.forYou.list(owner).length === 0
          )
        },
      'an agent’s own line never wakes another agent': async (w) => {
        const row = w.world.records.list(w.table('Suppliers').id)[0]?.id ?? ''
        const before = w.world.tasks.list({}).length
        w.world.discussion.say(row, '[@Scout](agent:ag_none) look', {
          actor: { kind: 'alpha', id: 'ag_x' },
        })
        return w.world.tasks.list({}).length === before
      },
    },
  },
)
