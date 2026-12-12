// Export a module (the 8 Dec plan, step 1): a module leaves as one file's bytes, checked and
// installable, with its shape, notes, workflows, scripts, checks, the files its scripts read and its
// agents, and none of its rows; its setup rows and lines only when ticked; the next version only
// when it differs; a module made here it reads goes with it; a key's shape never leaves.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkKit } from '@alpha/kit-sdk'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { setBusinessCase } from '../world/shape/manifest.ts'
import { World } from '../world/world.ts'
import {
  automations,
  setAutomationAgent,
  setAutomationState,
  syncAutomations,
} from './automations.ts'
import { exportLook, exportModule } from './export.ts'
import { install } from './kits/index.ts'
import { packLook } from './pack-look.ts'
import { installPack, unpack } from './packs.ts'

const KIT = join(import.meta.dirname, 'test-kit')
let home: string
let world: World
const ctx = { actor: { kind: 'person' as const, id: 'u_1' }, user: 'u_1' }
const alpha = { actor: { kind: 'alpha' as const } }

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-export-'))
  world = await World.open(join(home, 'tenants', 't_test'))
})

afterEach(() => {
  world.close()
  rmSync(home, { recursive: true, force: true })
})

// The export's bytes as a file, opened as an install opens it.
function opened(id: string, setup = false, at = 'out') {
  const out = exportModule(world, id, setup, ctx)
  mkdirSync(join(home, at), { recursive: true })
  const file = join(home, at, out.file)
  writeFileSync(file, out.bytes)
  const pack = unpack(file, join(home, 'kits', at), { developer: false })
  const manifest = parse(readFileSync(join(pack.dir, 'module.yaml'), 'utf8'))
  return { ...out, path: file, dir: pack.dir, manifest }
}

// A module as a conversation leaves it: two tables, a relation between them, a view, notes, a
// workflow with its script, a check, a file its script reads, and a row.
function rentals(): string {
  const m = world.shape.makeModule('Rentals', alpha)
  const sources = world.shape.makeTable(
    m.id,
    'Rental sources',
    [
      { name: 'Name', kind: 'text' },
      { name: 'On', kind: 'choice', choices: ['On', 'Off'], tones: { On: 'good' } },
    ],
    alpha,
    { setup: true },
  )
  const listings = world.shape.makeTable(
    m.id,
    'Rental listings',
    [
      { name: 'Address', kind: 'text' },
      { name: 'Rent per month', kind: 'money' },
      { name: 'Source', kind: 'relation', relatesTo: sources.id },
    ],
    alpha,
  )
  world.views.save(
    {
      table: listings.id,
      name: 'Cheapest first',
      config: { sorts: [{ field: 'Rent per month', dir: 'asc' }] },
      madeBy: 'alpha',
    },
    alpha,
  )
  world.records.add(
    sources.id,
    [
      {
        values: { Name: 'Avenue STL', On: 'On' },
        provenance: { kind: 'estimated', basis: 'a test' },
      },
    ],
    alpha,
  )
  writeFileSync(
    join(m.dir, 'NOTES.md'),
    '# Rentals\n\nHomes and apartments for rent, gathered from listings pages.\n\n- **Rental sources:** the pages.\n',
  )
  mkdirSync(join(m.dir, 'scripts', 'reader'), { recursive: true })
  writeFileSync(join(m.dir, 'scripts', 'reader', 'run.js'), 'export default async () => ({})\n')
  mkdirSync(join(m.dir, 'files'), { recursive: true })
  writeFileSync(join(m.dir, 'files', 'streets.txt'), 'Main St\n')
  mkdirSync(join(m.dir, 'tests'), { recursive: true })
  writeFileSync(
    join(m.dir, 'tests', 'reads.yaml'),
    '# The reader on one source.\nautomation: Avenue\nrows:\n  Rental sources:\n    - { Name: Avenue STL, On: On }\nexpect:\n  result: {}\n',
  )
  mkdirSync(join(m.dir, 'workflows'), { recursive: true })
  writeFileSync(
    join(m.dir, 'workflows', 'avenue.md'),
    '---\nname: Avenue\ndescription: Reads the Avenue page.\ntrigger: { every: day, at: "07:00" }\nsteps:\n  - name: Avenue\n    does: Reads it.\n    runs: { script: scripts/reader/run.js }\n  - name: Look over\n    does: Looks the new ones over.\n    wakes: true\ntouches: [Rental listings, Rental sources]\n---\nReads it.\n',
  )
  mkdirSync(join(m.dir, '.claude'))
  writeFileSync(join(m.dir, '.claude', 'settings.json'), '{}')
  world.shape.writeManifest(m)
  syncAutomations(world, m, 'paused')
  return m.id
}

describe('Export a module', () => {
  it('sends a module made here as a 0.1.0 file that checks and installs, rows left out', async () => {
    const id = rentals()
    const look = exportLook(world, id)
    expect(look).toMatchObject({
      module: 'Rentals',
      about: 'Homes and apartments for rent, gathered from listings pages.',
      files: [{ module: id, name: 'Rentals', version: '0.1.0', file: 'rentals-0.1.0.alphakit' }],
      setup: { rows: 1, lines: 0 },
      refused: null,
    })
    const out = opened(id)
    expect(out.file).toBe('rentals-0.1.0.alphakit')
    expect(out.words).toMatch(
      /^Exported Rentals 0\.1\.0: 2 tables, 1 workflow, 1 script, 1 check, 1 file its scripts read, no rows\.$/,
    )
    expect(out.manifest).toMatchObject({
      name: 'Rentals',
      version: '0.1.0',
      api: 7,
      description: 'Homes and apartments for rent, gathered from listings pages.',
    })
    expect(out.manifest.uses).toBeUndefined()
    expect(out.manifest.tables[0].fields[1]).toEqual({
      name: 'On',
      kind: 'choice',
      choices: ['On', 'Off'],
      tones: { On: 'good' },
    })
    for (const f of [
      'NOTES.md',
      'workflows/avenue.md',
      'scripts/reader/run.js',
      'tests/reads.yaml',
      'files/streets.txt',
    ])
      expect(existsSync(join(out.dir, f))).toBe(true)
    expect(existsSync(join(out.dir, '.claude'))).toBe(false)
    expect(existsSync(join(out.dir, 'setup.yaml'))).toBe(false)
    expect(checkKit(out.dir)).toEqual([])
    // it installs into another world, unsigned: the shape and the workflow, none of the rows
    const other = await World.open(join(home, 'tenants', 't_other'))
    try {
      const done = await installPack(other, out.path, join(home, 'other-kits'), ctx, {
        developer: false,
      })
      expect(done.words).toBe('Installed Rentals 0.1.0, its workflows paused.')
      const m = other.shape.module(done.module)
      expect(other.shape.tables(done.module).map((t) => [t.name, t.fields.length])).toEqual([
        ['Rental sources', 2],
        ['Rental listings', 3],
      ])
      expect(other.records.count(other.shape.table('Rental sources')?.id as string)).toBe(0)
      expect(automations(other, done.module).map((a) => [a.name, a.state])).toEqual([
        ['Avenue', 'paused'],
      ])
      expect(existsSync(join(m?.dir ?? '', 'files', 'streets.txt'))).toBe(true)
    } finally {
      other.close()
    }
    // the row stays here, and Logs says what left
    expect(world.records.count(world.shape.table('Rental sources')?.id as string)).toBe(1)
    expect(world.lines({ kinds: ['exported'], limit: 5 })).toHaveLength(1)
  })

  it('takes the next version only when something differs from the last export', () => {
    const id = rentals()
    expect(opened(id, false, 'a').manifest.version).toBe('0.1.0')
    expect(opened(id, false, 'b').manifest.version).toBe('0.1.0')
    const m = world.shape.module(id)
    writeFileSync(join(m?.dir ?? '', 'NOTES.md'), '# Rentals\n\nHomes for rent, read daily.\n')
    expect(opened(id, false, 'c').manifest.version).toBe('0.1.1')
    expect(exportLook(world, id).files[0]?.version).toBe('0.1.1')
  })

  it('carries the agent its workflow wakes, its instructions, skills and model, never its memory', () => {
    const id = rentals()
    const agent = world.agents.add({
      id: 'ag_scout',
      name: 'Scout',
      title: 'Looks listings over',
      description: 'Ask it which new listings are worth a visit.',
      model: null,
      madeBy: null,
    })
    const dir = world.agents.dirOf(agent.id)
    writeFileSync(join(dir, 'AGENT.md'), 'Look at the rent first.\n')
    mkdirSync(join(dir, 'skills', 'visit'), { recursive: true })
    writeFileSync(
      join(dir, 'skills', 'visit', 'SKILL.md'),
      '---\nname: Visit\ndescription: How to book a visit.\n---\nCall first.\n',
    )
    const avenue = automations(world, id)[0]
    setAutomationAgent(world, avenue?.id ?? '', agent.id, 'u_1')
    const out = opened(id)
    expect(out.words).toMatch(/, the agent Scout, no rows\.$/)
    expect(readFileSync(join(out.dir, 'agents', 'scout', 'AGENT.md'), 'utf8')).toBe(
      '---\nname: Scout\ntitle: Looks listings over\ndescription: Ask it which new listings are worth a visit.\n---\n\nLook at the rent first.\n',
    )
    expect(existsSync(join(out.dir, 'agents', 'scout', 'skills', 'visit', 'SKILL.md'))).toBe(true)
    expect(readFileSync(join(out.dir, 'workflows', 'avenue.md'), 'utf8')).toContain('wakes: scout')
    expect(checkKit(out.dir)).toEqual([])
  })

  it('sends its setup rows and its own lines only when ticked, never a May', () => {
    const id = rentals()
    const m = world.shape.module(id)
    const person = { actor: { kind: 'person' as const, id: 'u_1' }, user: 'u_1' }
    world.rules.save(
      {
        side: 'never',
        module: id,
        agent: null,
        user: null,
        automation: null,
        covers: { does: ['send'] },
        said: null,
      },
      person,
    )
    world.rules.save(
      {
        side: 'may',
        module: id,
        agent: null,
        user: null,
        automation: null,
        covers: { does: ['read'] },
        said: null,
      },
      person,
    )
    world.how.keep('Say the rent per month first.', { module: id }, person)
    expect(exportLook(world, id).setup).toEqual({ rows: 1, lines: 2 })
    const without = opened(id, false, 'off')
    expect(existsSync(join(without.dir, 'setup.yaml'))).toBe(false)
    expect(existsSync(join(without.dir, 'rules.yaml'))).toBe(false)
    const ticked = opened(id, true, 'on')
    expect(ticked.manifest.version).toBe('0.1.1') // it differs from the export before
    expect(parse(readFileSync(join(ticked.dir, 'setup.yaml'), 'utf8'))).toEqual({
      'Rental sources': [
        { key: expect.stringMatching(/^r/), values: { Name: 'Avenue STL', On: 'On' } },
      ],
    })
    const rules = parse(readFileSync(join(ticked.dir, 'rules.yaml'), 'utf8'))
    expect(rules.boundaries).toEqual([{ key: expect.any(String), side: 'never', does: ['send'] }])
    expect(rules.how).toEqual([{ key: expect.any(String), words: 'Say the rent per month first.' }])
    expect(ticked.words).toMatch(/with your setup: 1 row and 2 lines\.$/)
    expect(checkKit(ticked.dir)).toEqual([])
    expect(m?.name).toBe('Rentals')
  })

  it('takes a module made here that it reads along, named in its uses; a kit or a connector by name', async () => {
    await install(world, KIT, ctx)
    const mail = world.shape.makeModule('Mail', { actor: { kind: 'connector', id: 'gmail' } })
    const messages = world.shape.makeTable(
      mail.id,
      'Messages',
      [{ name: 'Subject', kind: 'text' }],
      alpha,
    )
    const helpers = world.shape.makeModule('Helpers', alpha)
    const people = world.shape.makeTable(
      helpers.id,
      'Helpers list',
      [{ name: 'Name', kind: 'text' }],
      alpha,
    )
    const m = world.shape.makeModule('Orders desk', alpha)
    world.shape.makeTable(
      m.id,
      'Deliveries',
      [
        {
          name: 'Supplier',
          kind: 'relation',
          relatesTo: world.shape.table('Suppliers')?.id as string,
        },
        { name: 'Asked in', kind: 'relation', relatesTo: messages.id },
        { name: 'Who', kind: 'relation', relatesTo: people.id },
      ],
      alpha,
    )
    const look = exportLook(world, m.id)
    expect(look.refused).toBeNull()
    expect(look.files.map((f) => f.file)).toEqual([
      'helpers-0.1.0.alphakit',
      'orders-desk-0.1.0.alphakit',
    ])
    expect(opened(m.id).manifest.uses).toEqual([
      { kit: 'Bakery', min: '0.1.0', tables: ['Suppliers'] },
      { connector: 'gmail', tables: ['Messages'] },
      { kit: 'Helpers', min: '0.1.0', tables: ['Helpers list'] },
    ])
    expect(exportLook(world, mail.id).refused).toBe(
      'Mail comes with its connection: connect it on the other Alpha instead.',
    )
  })

  it('sends a kit module as it is now: its version while nobody changed it, the next once they did', async () => {
    const m = await install(world, KIT, ctx)
    for (const a of automations(world, m.id)) setAutomationState(world, a.id, 'on', 'u_1')
    expect(opened(m.id, false, 'a').manifest.version).toBe('0.1.0')
    writeFileSync(join(m.dir, 'NOTES.md'), '# Bakery\n\nChanged by the person.\n')
    const out = opened(m.id, false, 'b')
    expect(out.manifest.version).toBe('0.1.1')
    expect(out.words).toMatch(
      /^Exported Bakery 0\.1\.1: 2 tables, 1 workflow, 2 scripts, 1 skill, 3 checks, no rows\./,
    )
    expect(readFileSync(join(out.dir, 'NOTES.md'), 'utf8')).toContain('Changed by the person')
    expect(existsSync(join(out.dir, 'setup.yaml'))).toBe(false)
    expect(checkKit(out.dir)).toEqual([])
  })

  it('stops at the shape of a key or a token, naming the file', () => {
    const id = rentals()
    const m = world.shape.module(id)
    // made up here, so no file in the repository holds the shape
    writeFileSync(
      join(m?.dir ?? '', 'scripts', 'reader', 'run.js'),
      `const key = '${['hf', 'x'.repeat(34)].join('_')}'\n`,
    )
    expect(exportLook(world, id).refused).toBe(
      'Rentals’s scripts/reader/run.js holds what looks like a key or a token, so it does not leave: take it out first.',
    )
    expect(() => exportModule(world, id, false, ctx)).toThrow(/scripts\/reader\/run.js holds/)
    expect(world.lines({ kinds: ['exported'], limit: 5 })).toHaveLength(0)
  })

  it('says before Import what a pack is, and what Import would refuse', async () => {
    const id = rentals()
    // what its business case says it keeps stands over its notes' first paragraph
    const m = world.shape.module(id)
    if (!m) throw new Error('no module')
    const keeps = 'Homes for rent under each page’s ceiling, and which were looked over'
    setBusinessCase(
      world.shape,
      m,
      { for: 'A person renting', keeps, decides: 'Which homes to visit' },
      'person',
      ctx,
    )
    expect(exportLook(world, id).about).toBe(keeps)
    const out = opened(id, true)
    // here, where it was made: a module of its name that came from no pack
    expect(packLook(world, out.path).refused).toBe('There is already a module called Rentals.')
    const other = await World.open(join(home, 'tenants', 't_other'))
    try {
      expect(packLook(other, out.path)).toEqual({
        name: 'Rentals',
        version: '0.1.0',
        about: keeps,
        signed: false,
        there: null,
        same: false,
        refused: null,
        keeps: [],
      })
      await installPack(other, out.path, join(home, 'other-kits'), ctx, { developer: false })
      expect(packLook(other, out.path)).toMatchObject({ there: '0.1.0', same: true })
    } finally {
      other.close()
    }
  })
})
