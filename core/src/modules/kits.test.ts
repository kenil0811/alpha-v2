// The kit installer and the ownership rule, on a made-up kit (test-kit/): never a client's.
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { CHIEF } from '../world/agents/index.ts'
import { run } from '../world/db.ts'
import type { Module } from '../world/shape/index.ts'
import { moduleNumber } from '../world/shape/numbers.ts'
import { listOrders, setListOrder } from '../world/table-prefs.ts'
import { World } from '../world/world.ts'
import { automations, setAutomationAgent, syncAutomations } from './automations.ts'
import { history } from './git.ts'
import { install, installedKits, takeBack, update, yours } from './kits/index.ts'

const KIT = join(import.meta.dirname, 'test-kit')
let home: string
let world: World
const ctx = { actor: { kind: 'person' as const, id: 'u_1' }, user: 'u_1' }
const alpha = { kind: 'alpha' as const }

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-kits-'))
  world = await World.open(join(home, 'tenants', 't_test'))
})

afterEach(() => {
  world.close()
  rmSync(home, { recursive: true, force: true })
})

describe('installing a kit', () => {
  it('makes its tables, lands its setup rows as the kit’s, and leaves its automations paused', async () => {
    const m = await install(world, KIT, ctx)
    expect(world.shape.tables(m.id).map((t) => [t.name, t.fields.map((f) => f.name)])).toEqual([
      ['Orders', ['Item', 'Quantity', 'Supplier']],
      ['Suppliers', ['Name', 'Email']],
    ])
    const suppliers = world.records.list(world.shape.table('Suppliers')?.id as string)
    expect(suppliers.map((r) => r.values.name)).toEqual(['Mill & Co', 'Dairy Farm'])
    expect(suppliers[0]?.provenance.name?.source).toMatchObject({
      connector: 'kit',
      account: 'Bakery 0.1.0',
      item: 'setup:mill',
    })
    expect(suppliers[0]?.provenance.email).toMatchObject({
      kind: 'assumed',
      basis: "the address on the mill's invoices",
    })
    expect(world.records.count(world.shape.table('Orders')?.id as string)).toBe(0)
    expect(automations(world, m.id).map((a) => [a.name, a.state, a.trigger])).toEqual([
      ['Counter', 'paused', { every: 'day', at: '07:00' }],
    ])
    expect(installedKits(world)).toEqual([
      {
        module: m.id,
        kit: 'Bakery',
        version: '0.1.0',
        source: KIT,
        api: 7,
        maintainer: null,
        core: false,
        updatedAt: expect.any(String),
        signed: null, // from a folder: no pack to be signed
      },
    ])
    expect(readFileSync(join(m.dir, 'module.yaml'), 'utf8')).toContain('example.com')
    expect((await history(m.dir)).map((c) => c.message)).toEqual(['Installed Bakery 0.1.0'])
    expect(world.lines({ kinds: ['installed'] })[0]?.words).toBe(
      'Installed Bakery 0.1.0: 2 tables, 2 setup rows, 1 automation (paused).',
    )
    await expect(install(world, KIT, ctx)).rejects.toThrow(/already installed/)
  })
})

describe('updating a kit', () => {
  it('puts a newer version’s choices where the kit has them, taking none away', async () => {
    const withKind = (dir: string, version: string, choices: string) =>
      writeFileSync(
        join(dir, 'module.yaml'),
        readFileSync(join(KIT, 'module.yaml'), 'utf8')
          .replace('version: 0.1.0', `version: ${version}`)
          .replace(
            '      - { name: Email, kind: email }',
            `      - { name: Email, kind: email }\n      - { name: Kind, kind: choice, choices: [${choices}] }`,
          ),
      )
    const first = join(home, 'kit-0.1.0')
    cpSync(KIT, first, { recursive: true })
    withKind(first, '0.1.0', 'Flour, Milk')
    await install(world, first, ctx)
    const suppliers = world.shape.table('Suppliers')?.id as string
    world.shape.setChoices(suppliers, 'Kind', ['Flour', 'Milk', 'Butter'], ctx)
    const next = join(home, 'kit-0.2.0')
    cpSync(KIT, next, { recursive: true })
    withKind(next, '0.2.0', 'Flour, Eggs')
    await update(world, 'Bakery', next, ctx)
    expect(world.shape.table(suppliers)?.fields.find((f) => f.name === 'Kind')?.choices).toEqual([
      'Flour',
      'Eggs',
      'Milk',
      'Butter',
    ])
  })

  it('drops a choice of a field that follows the work, but one a row still holds', async () => {
    const withKind = (dir: string, version: string, choices: string) =>
      writeFileSync(
        join(dir, 'module.yaml'),
        readFileSync(join(KIT, 'module.yaml'), 'utf8')
          .replace('version: 0.1.0', `version: ${version}`)
          .replace(
            '      - { name: Email, kind: email }',
            `      - { name: Email, kind: email }\n      - { name: Kind, kind: choice, auto: true, choices: [${choices}] }`,
          ),
      )
    const first = join(home, 'kit-0.1.0')
    cpSync(KIT, first, { recursive: true })
    withKind(first, '0.1.0', 'Flour, Milk')
    await install(world, first, ctx)
    const suppliers = world.shape.table('Suppliers')?.id as string
    world.shape.setChoices(suppliers, 'Kind', ['Flour', 'Milk', 'Butter'], ctx)
    world.records.add(
      suppliers,
      [
        {
          values: { Name: 'Larkfield', Kind: 'Butter' },
          provenance: { kind: 'estimated', basis: 'the test' },
        },
      ],
      ctx,
    )
    const next = join(home, 'kit-0.2.0')
    cpSync(KIT, next, { recursive: true })
    withKind(next, '0.2.0', 'Flour, Eggs')
    await update(world, 'Bakery', next, ctx)
    expect(world.shape.table(suppliers)?.fields.find((f) => f.name === 'Kind')?.choices).toEqual([
      'Flour',
      'Eggs',
      'Butter',
    ])
  })

  it('brings a newer version’s colours, and keeps the ones someone else set since', async () => {
    const withKind = (dir: string, version: string, tones: string) =>
      writeFileSync(
        join(dir, 'module.yaml'),
        readFileSync(join(KIT, 'module.yaml'), 'utf8')
          .replace('version: 0.1.0', `version: ${version}`)
          .replace(
            '      - { name: Email, kind: email }',
            `      - { name: Email, kind: email }\n      - { name: Kind, kind: choice, choices: [Flour, Milk], tones: { ${tones} } }\n      - { name: Grade, kind: choice, choices: [A, B], tones: { ${tones.replace('Flour', 'A').replace('Milk', 'B')} } }`,
          ),
      )
    const first = join(home, 'kit-0.1.0')
    cpSync(KIT, first, { recursive: true })
    withKind(first, '0.1.0', 'Flour: good, Milk: warn')
    await install(world, first, ctx)
    const suppliers = world.shape.table('Suppliers')?.id as string
    // the person makes Kind's colours their own; Grade they leave as the kit has it
    world.shape.setTones(suppliers, 'Kind', { Flour: 'accent' }, ctx)
    const next = join(home, 'kit-0.2.0')
    cpSync(KIT, next, { recursive: true })
    withKind(next, '0.2.0', 'Flour: bad, Milk: good')
    await update(world, 'Bakery', next, ctx)
    const field = (name: string) =>
      world.shape.table(suppliers)?.fields.find((f) => f.name === name)?.tones
    expect(field('Kind')).toEqual({ Flour: 'accent' })
    expect(field('Grade')).toEqual({ A: 'bad', B: 'good' })
  })

  it('installs a choice’s default (★), and a newer version’s, keeping the one someone else starred since', async () => {
    const withDefault = (dir: string, version: string, kind: string, grade: string) =>
      writeFileSync(
        join(dir, 'module.yaml'),
        readFileSync(join(KIT, 'module.yaml'), 'utf8')
          .replace('version: 0.1.0', `version: ${version}`)
          .replace(
            '      - { name: Email, kind: email }',
            `      - { name: Email, kind: email }\n      - { name: Kind, kind: choice, choices: [Flour, Milk], default: ${kind} }\n      - { name: Grade, kind: choice, choices: [A, B], default: ${grade} }`,
          ),
      )
    const first = join(home, 'kit-default-1')
    cpSync(KIT, first, { recursive: true })
    withDefault(first, '0.1.0', 'Flour', 'A')
    await install(world, first, ctx)
    const suppliers = world.shape.table('Suppliers')?.id as string
    const field = (name: string) =>
      world.shape.table(suppliers)?.fields.find((f) => f.name === name)?.default
    expect([field('Kind'), field('Grade')]).toEqual(['Flour', 'A'])
    // the person stars Milk on Kind; Grade they leave as the kit has it
    world.shape.setDefault(suppliers, 'Kind', 'Milk', ctx)
    const next = join(home, 'kit-default-2')
    cpSync(KIT, next, { recursive: true })
    withDefault(next, '0.2.0', 'Flour', 'B')
    await update(world, 'Bakery', next, ctx)
    expect([field('Kind'), field('Grade')]).toEqual(['Milk', 'B'])
  })

  it('keeps a renamed automation whole: its id, its state and its last run (matched by its file)', async () => {
    const m = await install(world, KIT, ctx)
    const before = automations(world, m.id).find((a) => a.name === 'Counter')
    if (!before) throw new Error('no Counter')
    run(
      world.db,
      "UPDATE automations SET state = 'on', last_run_at = ? WHERE id = ?",
      '2026-10-25T07:00:00.000Z',
      before.id,
    )
    const next = join(home, 'kit-0.2.0')
    cpSync(KIT, next, { recursive: true })
    writeFileSync(
      join(next, 'module.yaml'),
      readFileSync(join(KIT, 'module.yaml'), 'utf8').replace('version: 0.1.0', 'version: 0.2.0'),
    )
    writeFileSync(
      join(next, 'workflows', 'counter.md'),
      readFileSync(join(KIT, 'workflows', 'counter.md'), 'utf8').replace(
        'name: Counter',
        'name: Order counter',
      ),
    )
    await update(world, 'Bakery', next, ctx)
    const after = automations(world, m.id)
    expect(after.map((a) => a.name)).toEqual(['Order counter'])
    expect(after[0]).toMatchObject({
      id: before.id,
      state: 'on',
      lastRunAt: '2026-10-25T07:00:00.000Z',
    })
    expect(world.lines({ kinds: ['shaped'] }).map((l) => l.words)).toContain(
      'Counter is now called Order counter.',
    )
  })

  it('brings the kit’s sites on update, keeping the ones the person allowed on a card', async () => {
    const withSites = (dir: string, version: string, sites: string[]) =>
      writeFileSync(
        join(dir, 'module.yaml'),
        readFileSync(join(KIT, 'module.yaml'), 'utf8')
          .replace('version: 0.1.0', `version: ${version}`)
          .replace(
            'network:\n  - example.com',
            `network:\n${sites.map((s) => `  - ${s}`).join('\n')}`,
          ),
      )
    const first = join(home, 'kit-0.1.0')
    cpSync(KIT, first, { recursive: true })
    withSites(first, '0.1.0', ['mill.example', 'refuses.example'])
    const m = await install(world, first, ctx)
    // the person let a reader reach one more site on a card: reach() puts it on the list and says so
    const file = join(m.dir, 'module.yaml')
    const y = parse(readFileSync(file, 'utf8')) as { network: string[] }
    writeFileSync(
      file,
      readFileSync(file, 'utf8').replace(/network:\n/, 'network:\n  - flour.example\n'),
    )
    world.line({
      actor: { kind: 'system' },
      kind: 'shaped',
      words: 'Bakery may now read flour.example.',
      data: { module: m.id, host: 'flour.example' },
      module: m.id,
    })
    expect(y.network).toEqual(['mill.example', 'refuses.example'])
    const next = join(home, 'kit-0.2.0')
    cpSync(KIT, next, { recursive: true })
    withSites(next, '0.2.0', ['mill.example'])
    await update(world, 'Bakery', next, ctx)
    const sites = (parse(readFileSync(file, 'utf8')) as { network: string[] }).network
    expect(sites).toEqual(['mill.example', 'flour.example'])
    expect(world.lines({ kinds: ['shaped'] }).map((l) => l.words)).toContain(
      "Bakery's readers no longer read refuses.example: the kit's update took it off its sites.",
    )
  })

  it('says how a table first opens, and a newer version can change or drop it', async () => {
    const withView = (dir: string, version: string, view: string) =>
      writeFileSync(
        join(dir, 'module.yaml'),
        readFileSync(join(KIT, 'module.yaml'), 'utf8')
          .replace('version: 0.1.0', `version: ${version}`)
          .replace(
            'network:',
            `  - name: Deliveries\n    fields:\n      - { name: Day, kind: date }\n      - { name: Ends, kind: date }\n${view}network:`,
          ),
      )
    const first = join(home, 'kit-view-1')
    cpSync(KIT, first, { recursive: true })
    withView(first, '0.1.0', '    view: { kind: calendar, by: Day, until: Ends }\n')
    await install(world, first, ctx)
    const t = world.shape.table('Deliveries')
    expect(t?.startView).toEqual({
      kind: 'calendar',
      by: t?.fields.find((f) => f.name === 'Day')?.id,
      until: t?.fields.find((f) => f.name === 'Ends')?.id,
      group: null,
      measure: null,
    })
    expect(world.views.list(t?.id as string)).toEqual([]) // a start view is no saved list
    const next = join(home, 'kit-view-2')
    cpSync(KIT, next, { recursive: true })
    withView(next, '0.2.0', '')
    await update(world, 'Bakery', next, ctx)
    expect(world.shape.table('Deliveries')?.startView).toBeNull()
  })

  it('drops on update a list the kit no longer names, unless a person changed it, and from everyone’s order', async () => {
    const withViews = (dir: string, version: string, views: string) =>
      writeFileSync(
        join(dir, 'module.yaml'),
        readFileSync(join(KIT, 'module.yaml'), 'utf8')
          .replace('version: 0.1.0', `version: ${version}`)
          .replace(
            'network:',
            `  - name: Rounds\n    fields:\n      - { name: Day, kind: date }\n${views}network:`,
          ),
      )
    const first = join(home, 'kit-drop-1')
    cpSync(KIT, first, { recursive: true })
    withViews(
      first,
      '0.1.0',
      '    views:\n      - { name: Soonest, sorts: [{ field: Day, dir: asc }] }\n      - { name: Latest, sorts: [{ field: Day, dir: desc }] }\n',
    )
    await install(world, first, ctx)
    const t = world.shape.table('Rounds')?.id as string
    const latest = world.views.list(t).find((v) => v.name === 'Latest')
    world.views.save(
      {
        table: t,
        id: latest?.id as string,
        name: 'Latest',
        config: { ...(latest?.config as object), search: 'x' },
      },
      ctx,
    )
    // a person keeps the table's lists in their own order
    const person = world.owner('Kenil').id
    const soonest = world.views.list(t).find((v) => v.name === 'Soonest')?.id as string
    setListOrder(world.db, person, t, [soonest, 'all', latest?.id as string])
    const next = join(home, 'kit-drop-2')
    cpSync(KIT, next, { recursive: true })
    withViews(next, '0.2.0', '')
    await update(world, 'Bakery', next, ctx)
    expect(world.views.list(t).map((v) => v.name)).toEqual(['Latest']) // the changed one stays
    expect(listOrders(world.db, person)[t]).toEqual(['all', latest?.id])
  })

  it('names the documents a table’s rows take, and a newer version adds kinds', async () => {
    const withDocs = (dir: string, version: string, kinds: string) =>
      writeFileSync(
        join(dir, 'module.yaml'),
        readFileSync(join(KIT, 'module.yaml'), 'utf8')
          .replace('version: 0.1.0', `version: ${version}`)
          .replace('  - name: Orders\n', `  - name: Orders\n    documents: [${kinds}]\n`),
      )
    const first = join(home, 'kit-docs-1')
    cpSync(KIT, first, { recursive: true })
    withDocs(first, '0.1.0', 'Invoice')
    const m = await install(world, first, ctx)
    expect(world.shape.table('Orders')?.documents).toEqual(['Invoice'])
    const next = join(home, 'kit-docs-2')
    cpSync(KIT, next, { recursive: true })
    withDocs(next, '0.2.0', 'Invoice, Receipt')
    await update(world, 'Bakery', next, ctx)
    expect(world.shape.table('Orders')?.documents).toEqual(['Invoice', 'Receipt'])
    expect(readFileSync(join(m.dir, 'module.yaml'), 'utf8')).toContain('documents:')
  })

  it('says how a table’s rows name people, and its setup rows become people', async () => {
    const dir = join(home, 'kit-people')
    cpSync(KIT, dir, { recursive: true })
    writeFileSync(
      join(dir, 'module.yaml'),
      readFileSync(join(KIT, 'module.yaml'), 'utf8').replace(
        '  - name: Suppliers\n',
        '  - name: Suppliers\n    people: { each: person, name: Name, emails: Email }\n',
      ),
    )
    const m = await install(world, dir, ctx)
    expect(world.shape.table('Suppliers')?.people).toEqual({
      each: 'person',
      name: 'Name',
      emails: 'Email',
    })
    const mill = world.people.byKey('email', 'mill@example.com') as string
    expect(world.people.get(mill)?.name).toBe('Mill & Co')
    expect(readFileSync(join(m.dir, 'module.yaml'), 'utf8')).toContain('people:')
  })

  it('brings the kit’s version and the other kits’ tables it uses on update', async () => {
    await install(world, KIT, ctx)
    // a made-up kit that comes to read the Bakery's suppliers in its second version
    const cafe = (version: string, uses: string) => {
      const dir = join(home, `cafe-${version}`)
      mkdirSync(dir, { recursive: true })
      writeFileSync(
        join(dir, 'module.yaml'),
        `name: Cafe\nversion: ${version}\napi: 7\n${uses}tables:\n  - name: Menu\n    fields:\n      - { name: Name, kind: text }\n`,
      )
      return dir
    }
    const m = await install(world, cafe('0.1.0', ''), ctx)
    const file = join(m.dir, 'module.yaml')
    const read = () => parse(readFileSync(file, 'utf8')) as { version: string; uses?: unknown }
    await update(
      world,
      'Cafe',
      cafe('0.2.0', 'uses:\n  - { kit: Bakery, tables: [Suppliers] }\n'),
      ctx,
    )
    expect(read()).toMatchObject({
      version: '0.2.0',
      uses: [{ kit: 'Bakery', tables: ['Suppliers'] }],
    })
    await update(world, 'Cafe', cafe('0.3.0', ''), ctx)
    expect(read().version).toBe('0.3.0')
    expect(read().uses).toBeUndefined()
  })

  it('leaves the folder as it was when an update fails, so a later one brings its files', async () => {
    const m = await install(world, KIT, ctx)
    const other = world.shape.makeModule('Shop', ctx)
    world.shape.makeTable(other.id, 'Deliveries', [{ name: 'Day', kind: 'date' }], ctx)
    const next = join(home, 'kit-clash')
    cpSync(KIT, next, { recursive: true })
    writeFileSync(join(next, 'NOTES.md'), '# Bakery\nNewer notes.\n')
    writeFileSync(
      join(next, 'module.yaml'),
      `${readFileSync(join(KIT, 'module.yaml'), 'utf8').replace('version: 0.1.0', 'version: 0.2.0').replace('network:', '  - name: Deliveries\n    fields:\n      - { name: Day, kind: date }\nnetwork:')}`,
    )
    await expect(update(world, 'Bakery', next, ctx)).rejects.toThrow(
      /There is already a table called Deliveries in Shop/,
    )
    expect(readFileSync(join(m.dir, 'NOTES.md'), 'utf8')).not.toContain('Newer notes')
    writeFileSync(
      join(next, 'module.yaml'),
      readFileSync(join(KIT, 'module.yaml'), 'utf8').replace('version: 0.1.0', 'version: 0.2.0'),
    )
    const report = await update(world, 'Bakery', next, ctx)
    expect(report.replaced).toEqual(['NOTES.md'])
    expect(readFileSync(join(m.dir, 'NOTES.md'), 'utf8')).toContain('Newer notes')
  })

  it('updates when the person typed a setup value back to the kit’s own, and theirs stands', async () => {
    await install(world, KIT, ctx)
    const suppliers = world.shape.table('Suppliers')?.id as string
    const mill = world.records.list(suppliers).find((r) => r.values.name === 'Mill & Co')
      ?.id as string
    // the kit assumed this address; the person typed another, then the kit's own again
    for (const email of ['orders@mill.example', 'mill@example.com'])
      world.records.change(
        suppliers,
        [
          {
            id: mill,
            values: { Email: email },
            provenance: { kind: 'stated', source: { message: 1 } },
          },
        ],
        ctx,
      )
    const next = join(home, 'kit-0.2.0')
    cpSync(KIT, next, { recursive: true })
    writeFileSync(
      join(next, 'module.yaml'),
      readFileSync(join(KIT, 'module.yaml'), 'utf8').replace('version: 0.1.0', 'version: 0.2.0'),
    )
    await update(world, 'Bakery', next, ctx)
    const after = world.records.list(suppliers).find((r) => r.id === mill)
    expect(after?.values.email).toBe('mill@example.com')
    expect(after?.provenance.email?.kind).toBe('stated')
    expect(installedKits(world)[0]?.version).toBe('0.2.0')
  })

  it('brings its views, and on update replaces only the ones nobody changed', async () => {
    const withViews = (dir: string, version: string, big: number) =>
      writeFileSync(
        join(dir, 'module.yaml'),
        readFileSync(join(KIT, 'module.yaml'), 'utf8')
          .replace('version: 0.1.0', `version: ${version}`)
          .replace(
            '      - { name: Supplier, kind: relation, relates_to: Suppliers }',
            `      - { name: Supplier, kind: relation, relates_to: Suppliers }\n    views:\n      - { name: Big, default: true, filters: { rules: [{ field: Quantity, op: gt, value: ${big} }] } }\n      - { name: Mine, sorts: [{ field: Item, dir: asc }] }`,
          ),
      )
    const first = join(home, 'kit-0.1.0')
    cpSync(KIT, first, { recursive: true })
    withViews(first, '0.1.0', 10)
    await install(world, first, ctx)
    const orders = world.shape.table('Orders')?.id as string
    expect(world.views.list(orders).map((v) => [v.name, v.madeBy, v.isDefault])).toEqual([
      ['Big', 'kit', true],
      ['Mine', 'kit', false],
    ])
    // the person changes Mine; the kit's next version changes both
    const mine = world.views.list(orders).find((v) => v.name === 'Mine')
    world.views.save(
      {
        table: orders,
        id: mine?.id as string,
        name: 'Mine',
        config: { sorts: [{ field: 'Item', dir: 'desc' }] },
      },
      ctx,
    )
    const next = join(home, 'kit-0.2.0')
    cpSync(KIT, next, { recursive: true })
    withViews(next, '0.2.0', 50)
    await update(world, 'Bakery', next, ctx)
    const [big, kept] = world.views.list(orders)
    expect(big?.config.filters.rules[0]?.value).toBe(50)
    expect(kept?.config.sorts[0]?.dir).toBe('desc')
  })

  it('keeps a list it renamed in its place among the person’s lists', async () => {
    const withLists = (dir: string, version: string, lists: string, history = '') => {
      cpSync(KIT, dir, { recursive: true })
      writeFileSync(
        join(dir, 'module.yaml'),
        readFileSync(join(KIT, 'module.yaml'), 'utf8')
          .replace('version: 0.1.0', `version: ${version}`)
          .replace(
            '      - { name: Supplier, kind: relation, relates_to: Suppliers }',
            `      - { name: Supplier, kind: relation, relates_to: Suppliers }\n    views:\n${lists}`,
          ) + history,
      )
      return dir
    }
    const old = '      - { name: By turn, default: true }\n      - { name: Sent }'
    await install(world, withLists(join(home, 'kit-0.1.0'), '0.1.0', old), ctx)
    const orders = world.shape.table('Orders')?.id as string
    const ids = world.views.list(orders).map((v) => v.id)
    await update(
      world,
      'Bakery',
      withLists(
        join(home, 'kit-0.2.0'),
        '0.2.0',
        '      - { name: To do, default: true, sorts: [{ field: Item, dir: asc }] }\n      - { name: Sent }',
        '\nhistory:\n  lists:\n    - { from: By turn, to: To do, in: 0.2.0, table: Orders }\n',
      ),
      ctx,
    )
    expect(world.views.list(orders).map((v) => [v.id, v.name, v.isDefault])).toEqual([
      [ids[0], 'To do', true],
      [ids[1], 'Sent', false],
    ])
  })

  it('replaces a setup row a script only computed on, as nobody changed it', async () => {
    const kits = join(import.meta.dirname, '..', '..', '..', 'journeys', 'fixtures', 'kits')
    await install(world, join(kits, 'bids'), ctx)
    const bids = world.shape.table('Bids')?.id as string
    const harbor = () => world.records.list(bids).find((r) => r.values.name === 'Harbor Mill')
    // the module's script works out its Fit: a script's figure, never the person's change
    world.records.change(
      bids,
      [
        {
          id: harbor()?.id as string,
          values: { Fit: 'Fits' },
          provenance: { kind: 'computed', source: { formula: 'Measure the bids' } },
        },
      ],
      { actor: { kind: 'system' } },
    )
    const next = join(home, 'bids-next')
    cpSync(join(kits, 'bids-2'), next, { recursive: true })
    writeFileSync(
      join(next, 'setup.yaml'),
      readFileSync(join(next, 'setup.yaml'), 'utf8').replace(
        'trading since 1984',
        'trading since 1980',
      ),
    )
    await update(world, 'Bids', next, ctx)
    expect(harbor()?.values.note).toBe('Family firm, trading since 1980')
  })

  it('replaces what nobody changed, keeps what the person changed, and deletes nothing', async () => {
    const m = await install(world, KIT, ctx)
    // the person changes a skill's words and one supplier
    writeFileSync(
      join(m.dir, 'skills/count/SKILL.md'),
      '---\nname: count\ndescription: mine\n---\nMy words.\n',
    )
    const suppliers = world.shape.table('Suppliers')?.id as string
    const dairy = world.records.list(suppliers).find((r) => r.values.name === 'Dairy Farm')
      ?.id as string
    world.records.change(
      suppliers,
      [
        {
          id: dairy,
          values: { Email: 'orders@dairy.example' },
          provenance: { kind: 'stated', source: { message: 1 } },
        },
      ],
      ctx,
    )
    // the kit's next version changes the notes, the skill and both suppliers, adds a field and a file
    const next = join(home, 'kit-0.2.0')
    cpSync(KIT, next, { recursive: true })
    writeFileSync(
      join(next, 'module.yaml'),
      readFileSync(join(next, 'module.yaml'), 'utf8')
        .replace('version: 0.1.0', 'version: 0.2.0')
        .replace(
          '      - { name: Email, kind: email }',
          '      - { name: Email, kind: email }\n      - { name: Phone, kind: phone }',
        ),
    )
    writeFileSync(join(next, 'NOTES.md'), '# Bakery\n\nNewer notes.\n')
    writeFileSync(
      join(next, 'skills/count/SKILL.md'),
      '---\nname: count\ndescription: newer\n---\nNewer words.\n',
    )
    writeFileSync(
      join(next, 'setup.yaml'),
      'Suppliers:\n  - key: mill\n    values: { Name: Mill & Sons, Email: mill@example.com }\n  - key: dairy\n    values: { Name: Dairy Farm Ltd, Email: dairy@example.com }\n',
    )
    writeFileSync(join(next, 'skills/count/README.md'), 'New in 0.2.0.\n')
    // a script the kit no longer ships goes with the update, unchanged as it came
    rmSync(join(next, 'scripts/read'), { recursive: true })

    const report = await update(world, 'Bakery', next, ctx)
    expect(report).toEqual({
      replaced: ['NOTES.md'],
      kept: ['skills/count/SKILL.md'],
      added: ['skills/count/README.md'],
      removed: ['scripts/read/run.js'],
      rowsLanded: 1,
      rowsKept: 1,
      tasks: [],
    })
    expect(existsSync(join(m.dir, 'scripts/read/run.js'))).toBe(false)
    expect(readFileSync(join(m.dir, 'skills/count/SKILL.md'), 'utf8')).toContain('My words.')
    expect(readFileSync(join(m.dir, 'NOTES.md'), 'utf8')).toContain('Newer notes.')
    const rows = world.records.list(suppliers)
    expect(rows.map((r) => [r.values.name, r.values.email])).toEqual([
      ['Mill & Sons', 'mill@example.com'],
      ['Dairy Farm', 'orders@dairy.example'],
    ])
    expect(world.shape.table('Suppliers')?.fields.map((f) => f.name)).toEqual([
      'Name',
      'Email',
      'Phone',
    ])
    expect(installedKits(world)[0]?.version).toBe('0.2.0')
    expect((await history(m.dir)).map((c) => c.message)).toEqual([
      'Updated Bakery 0.2.0',
      'Before the kit update',
      'Installed Bakery 0.1.0',
    ])
  })
})

describe('a module inside another', () => {
  const kitWithin = (version: string, within: string | null) => {
    const dir = join(home, `kit-${version}`)
    cpSync(KIT, dir, { recursive: true })
    const yaml = readFileSync(join(KIT, 'module.yaml'), 'utf8').replace(
      'version: 0.1.0',
      `version: ${version}${within ? `\nwithin: ${within}` : ''}`,
    )
    writeFileSync(join(dir, 'module.yaml'), yaml)
    return dir
  }

  it('goes inside the module its kit names, made empty when there is none', async () => {
    const m = await install(world, kitWithin('0.1.0', 'Shops'), ctx)
    const shops = world.shape.module('Shops')
    expect(shops && world.shape.tables(shops.id)).toEqual([])
    expect(world.shape.module(m.id)?.parent).toBe(shops?.id)
    expect(world.shape.placedBy(m.id)).toBe('kit')
    expect(readFileSync(join(m.dir, 'module.yaml'), 'utf8')).toContain('within: Shops')
    // a moved module's line says its new address (shape/numbers.ts)
    expect(world.lines({ kinds: ['shaped'] }).map((l) => l.words)).toContain(
      `Put Bakery inside Shops; it is ${moduleNumber(world.db, m.id)} now.`,
    )
  })

  it('keeps where the person put it over the kit’s place on update', async () => {
    const m = await install(world, kitWithin('0.1.0', 'Shops'), ctx)
    world.shape.makeModule('Kitchen', ctx)
    world.shape.place(m.id, 'Kitchen', ctx)
    await update(world, 'Bakery', kitWithin('0.2.0', 'Shops'), ctx)
    expect(world.shape.module(m.id)?.parent).toBe(world.shape.module('Kitchen')?.id)
    expect(readFileSync(join(m.dir, 'module.yaml'), 'utf8')).toContain('within: Kitchen')
  })

  it('moves an untouched module where a newer kit says', async () => {
    const m = await install(world, kitWithin('0.1.0', null), ctx)
    expect(world.shape.module(m.id)?.parent).toBeNull()
    await update(world, 'Bakery', kitWithin('0.2.0', 'Shops'), ctx)
    expect(world.shape.module(m.id)?.parent).toBe(world.shape.module('Shops')?.id)
  })

  it('never sits inside itself or one of its own modules', async () => {
    const a = world.shape.makeModule('A', ctx)
    const b = world.shape.makeModule('B', ctx)
    const c = world.shape.makeModule('C', ctx)
    world.shape.place(b.id, a.id, ctx)
    world.shape.place(c.id, b.id, ctx)
    expect(() => world.shape.place(a.id, a.id, ctx)).toThrow(/inside itself/)
    expect(() => world.shape.place(a.id, c.id, ctx)).toThrow(/C is inside A/)
    expect(world.shape.within(a.id)).toEqual([a.id, b.id, c.id])
    world.shape.place(c.id, null, ctx)
    expect(world.shape.module(c.id)?.parent).toBeNull()
    expect(world.lines({ kinds: ['shaped'] }).at(-1)?.words).toBe(
      `Moved C out of B, to the top level; it is ${moduleNumber(world.db, c.id)} now.`,
    )
  })
})

describe('Alpha’s own modules', () => {
  it('installs each shipped kit once with its automations on, and updates it when a newer one ships', async () => {
    const { keepDefaults, newer } = await import('./defaults.ts')
    const dir = join(home, 'defaults')
    cpSync(KIT, join(dir, 'bakery'), { recursive: true })
    const system = { actor: { kind: 'system' as const } }
    expect(await keepDefaults(world, system, dir)).toEqual(["Installed Bakery 0.1.0, Alpha's own."])
    const m = world.shape.module('Bakery')
    expect(m).toBeTruthy()
    const { automations } = await import('./automations.ts')
    expect(automations(world, m?.id).every((a) => a.state === 'on')).toBe(true)
    expect(await keepDefaults(world, system, dir)).toEqual([])
    writeFileSync(
      join(dir, 'bakery', 'module.yaml'),
      readFileSync(join(KIT, 'module.yaml'), 'utf8').replace('version: 0.1.0', 'version: 0.10.0'),
    )
    expect(await keepDefaults(world, system, dir)).toEqual([
      "Updated Bakery to 0.10.0, Alpha's own.",
    ])
    expect(installedKits(world)[0]?.version).toBe('0.10.0')
    expect([newer('0.10.0', '0.9.1'), newer('0.2.0', '0.2.0'), newer('1.0', '0.9.9')]).toEqual([
      true,
      false,
      true,
    ])
  })
})

describe('the contracts a kit signs', () => {
  function copyKit(change: (manifest: string) => string, extra?: Record<string, string>): string {
    const dir = join(home, 'kit')
    cpSync(KIT, dir, { recursive: true })
    writeFileSync(join(dir, 'module.yaml'), change(readFileSync(join(KIT, 'module.yaml'), 'utf8')))
    for (const [path, text] of Object.entries(extra ?? {})) writeFileSync(join(dir, path), text)
    return dir
  }

  it('refuses a kit that uses one not there, or an api this Alpha does not serve', async () => {
    const uses = copyKit((m) => `${m}uses:\n  - { kit: Orchard, min: '0.2' }\n`)
    await expect(install(world, uses, ctx)).rejects.toThrow(/uses Orchard, which is not there/)
    const api = copyKit((m) => m.replace('api: 7', 'api: 6'))
    await expect(install(world, api, ctx)).rejects.toThrow(/api: 6; this Alpha serves 7/)
  })

  it('refuses a kit that says no api', async () => {
    const dir = copyKit((m) => m.replace('api: 7\n', ''))
    await expect(install(world, dir, ctx)).rejects.toThrow(/says no api/)
  })

  it('keeps who maintains a kit, and an automation’s description', async () => {
    const dir = copyKit((m) => `${m}maintainer: { name: Avilo, address: kits@avilo.example }\n`, {
      'workflows/counter.md':
        '---\nname: Counter\ndescription: Counts the orders.\ntrigger: [{ every: day, at: "07:00" }, { changes: Orders }]\nsteps:\n  - name: Counter\n    does: Counts the orders each morning.\n    runs: { script: scripts/count/run.js }\ntouches: [Orders]\nbudget: { minutes: 5 }\n---\nCounts the orders each morning.\n',
    })
    const m = await install(world, dir, ctx)
    expect(installedKits(world)[0]?.maintainer).toEqual({
      name: 'Avilo',
      address: 'kits@avilo.example',
    })
    const [counter] = automations(world, m.id)
    expect(counter?.description).toBe('Counts the orders.')
    expect(Array.isArray(counter?.trigger) ? counter.trigger.length : 0).toBe(2)
  })

  it('says what is wrong with a kit before anything installs', async () => {
    const dir = copyKit((m) => m, {
      'workflows/bad.md':
        '---\nname: Bad\ntrigger: { changes: Nowhere }\nsteps:\n  - name: Bad\n    does: Bad\n    runs: { script: scripts/none/run.js }\ntouches: [Elsewhere]\neffects: [fly]\n---\n',
    })
    await expect(install(world, dir, ctx)).rejects.toThrow(
      /runs scripts\/none\/run.js, which is not in the kit.*touches Elsewhere.*names the effect fly.*runs when Nowhere changes.*has no brief/s,
    )
  })
})

describe('a kit’s automations and its agents', () => {
  // the test kit with an agent of its own, and its automation waking it by key
  function withAgent(routine: string | null = null): string {
    const dir = join(home, 'kit-agent')
    cpSync(KIT, dir, { recursive: true })
    writeFileSync(join(dir, 'module.yaml'), readFileSync(join(KIT, 'module.yaml'), 'utf8'))
    writeFileSync(
      join(dir, 'workflows', 'counter.md'),
      '---\nname: Counter\ntrigger: { changes: Orders }\nsteps:\n  - name: Counter\n    does: Counts the orders when one changes, and hands the baker what needs a look.\n    runs: { script: scripts/count/run.js }\n    wakes: baker\ntouches: [Orders]\n---\nCounts the orders when one changes, and hands the baker what needs a look.\n',
    )
    mkdirSync(join(dir, 'agents', 'baker', 'automations'), { recursive: true })
    writeFileSync(
      join(dir, 'agents', 'baker', 'AGENT.md'),
      '---\nname: Baker\ntitle: Bakes\ndescription: Looks after the orders.\n---\nAnswer from the tables.\n',
    )
    if (routine) writeFileSync(join(dir, 'agents', 'baker', 'automations', 'routine.md'), routine)
    return dir
  }

  it('wakes the agent an automation names by its key, and a person’s pick on Setup stays', async () => {
    const m = await install(world, withAgent(), ctx)
    const baker = world.agents.byName('Baker')?.id as string
    const counter = () => automations(world, m.id).find((s) => s.name === 'Counter')
    expect(counter()?.agent).toBe(baker)
    setAutomationAgent(world, counter()?.id as string, CHIEF, 'u_1')
    syncAutomations(world, world.shape.module(m.id) as Module, 'paused')
    expect(counter()?.agent).toBe(CHIEF)
  })

  it('refuses code in a skill, the module’s or its agent’s: code is a script', async () => {
    const dir = withAgent()
    writeFileSync(join(dir, 'skills', 'count', 'tally.js'), 'export default async () => ({})\n')
    mkdirSync(join(dir, 'agents', 'baker', 'skills', 'bake'), { recursive: true })
    writeFileSync(join(dir, 'agents', 'baker', 'skills', 'bake', 'oven.mjs'), 'export {}\n')
    await expect(install(world, dir, ctx)).rejects.toThrow(
      /skills\/count\/tally.js is code in a skill.*agents\/baker\/skills\/bake\/oven.mjs is code in a skill/s,
    )
  })

  it('refuses an automation naming an agent it does not carry, and an agent’s routine its module starts', async () => {
    const dir = withAgent(
      '---\nname: Watch\ntrigger: { changes: Orders }\nwakes: true\n---\nLooks when an order changes.\n',
    )
    writeFileSync(
      join(dir, 'workflows', 'counter.md'),
      readFileSync(join(dir, 'workflows', 'counter.md'), 'utf8').replace(
        'wakes: baker',
        'wakes: miller',
      ),
    )
    await expect(install(world, dir, ctx)).rejects.toThrow(
      /routine.md runs when a row changes, reaches a state or a document is filed.*Counter's step Counter wakes miller, which is not one of the kit's agents \(baker\)/s,
    )
  })
})

describe('stable keys and tombstones', () => {
  function kitAt(version: string, manifest: (m: string) => string, setup?: string): string {
    const dir = join(home, `kit-${version}`)
    cpSync(KIT, dir, { recursive: true })
    writeFileSync(
      join(dir, 'module.yaml'),
      manifest(
        readFileSync(join(KIT, 'module.yaml'), 'utf8').replace(
          'version: 0.1.0',
          `version: ${version}`,
        ),
      ),
    )
    if (setup !== undefined) writeFileSync(join(dir, 'setup.yaml'), setup)
    return dir
  }

  it('renames a field in place when the kit declares it, keyed, and leaves what the person removed removed', async () => {
    const m = await install(
      world,
      kitAt('0.1.0', (x) => x),
      ctx,
    )
    const orders = world.shape.table('Orders') as { id: string }
    world.records.add(
      orders.id,
      [
        {
          values: { Item: 'Flour', Quantity: 2 },
          provenance: { kind: 'estimated', basis: 'a guess' },
        },
      ],
      { actor: alpha },
    )
    // the person removes Quantity and a whole table of the kit's
    world.shape.removeField(orders.id, 'Quantity', ctx)
    world.shape.removeTable((world.shape.table('Suppliers') as { id: string }).id, ctx)
    const newer = kitAt(
      '0.2.0',
      (x) =>
        `${x.replace('{ name: Item, kind: text }', '{ name: What, kind: text, key: Item }')}history:\n  renamed: [{ from: Item, to: What, in: 0.2.0 }]\n`,
    )
    await update(world, m.name, newer, ctx)
    const t = world.shape.table('Orders')
    expect(t?.fields.map((f) => [f.name, f.key])).toEqual([
      ['What', 'Item'],
      ['Supplier', 'Supplier'],
    ])
    expect(world.records.list(orders.id)[0]?.values.what).toBe('Flour')
    expect(world.shape.table('Suppliers')).toBeUndefined()
  })

  it('finds a table the person renamed by its lasting key: no second one on update', async () => {
    const m = await install(
      world,
      kitAt('0.1.0', (x) => x),
      ctx,
    )
    const suppliers = world.shape.table('Suppliers') as { id: string }
    world.shape.rename({ table: suppliers.id }, 'Vendors', ctx)
    // the newer version adds a field to Suppliers, a relation to it and a setup row, by its own name
    const newer = kitAt(
      '0.2.0',
      (x) =>
        x
          .replace(
            '      - { name: Email, kind: email }',
            '      - { name: Email, kind: email }\n      - { name: Phone, kind: phone }',
          )
          .replace(
            '      - { name: Supplier, kind: relation, relates_to: Suppliers }',
            '      - { name: Supplier, kind: relation, relates_to: Suppliers }\n      - { name: Backup, kind: relation, relates_to: Suppliers }',
          ),
      `Suppliers:\n  - key: mill\n    values: { Name: Mill & Co, Email: mill@example.com }\n  - key: oven\n    values: { Name: Oven Works }\n`,
    )
    await update(world, m.name, newer, ctx)
    expect(world.shape.tables(m.id).map((t) => [t.name, t.key])).toEqual([
      ['Orders', 'Orders'],
      ['Vendors', 'Suppliers'],
    ])
    const vendors = world.shape.table(suppliers.id)
    expect(vendors?.fields.map((f) => f.name)).toEqual(['Name', 'Email', 'Phone'])
    expect(world.records.list(suppliers.id).map((r) => r.values.name)).toContain('Oven Works')
    const orders = world.shape.table('Orders')
    expect(orders?.fields.filter((f) => f.kind === 'relation').map((f) => f.relatesTo)).toEqual([
      suppliers.id,
      suppliers.id,
    ])
  })

  it('takes a kit’s module back by its key after a rename, and refuses a second install', async () => {
    const m = await install(world, KIT, ctx)
    world.shape.renameModule(m.id, 'Shop', ctx)
    await expect(install(world, KIT, ctx)).rejects.toThrow(/already installed: update it instead/)
    const report = await update(
      world,
      'Bakery',
      kitAt('0.2.0', (x) => x),
      ctx,
    )
    expect(report).toBeDefined()
    expect(world.shape.modules().map((x) => x.name)).toEqual(['Shop'])
  })

  it('hides a field the kit no longer uses, keeping its rows, and lists it as removable', async () => {
    const m = await install(
      world,
      kitAt('0.1.0', (x) => x),
      ctx,
    )
    const orders = world.shape.table('Orders') as { id: string }
    world.records.add(
      orders.id,
      [
        {
          values: { Item: 'Flour', Quantity: 2 },
          provenance: { kind: 'estimated', basis: 'a guess' },
        },
      ],
      { actor: alpha },
    )
    const newer = kitAt('0.2.0', (x) => `${x}history:\n  removed: [{ key: Quantity, in: 0.2.0 }]\n`)
    await update(world, m.name, newer, ctx)
    expect(world.shape.table('Orders')?.fields.map((f) => f.name)).toEqual(['Item', 'Supplier'])
    const y = yours(world, m.id)
    expect(y.removed).toEqual([
      {
        table: 'Orders',
        tableId: orders.id,
        fieldId: expect.any(String),
        name: 'Quantity',
        rows: 1,
      },
    ])
    world.shape.removeHiddenField(orders.id, y.removed[0]?.fieldId as string, ctx)
    expect(yours(world, m.id).removed).toEqual([])
    expect(world.records.list(orders.id)[0]?.values).toEqual({ item: 'Flour' })
  })

  it('lists what is yours and gives the kit’s version back', async () => {
    const dir = kitAt(
      '0.1.0',
      (x) => x,
      'Suppliers:\n  - { key: mill, values: { Name: Mill & Co, Email: me@mill.example } }\n',
    )
    const m = await install(world, dir, ctx)
    const suppliers = world.shape.table('Suppliers') as { id: string }
    const row = world.records.byKey(suppliers.id, 'setup:mill') as string
    world.records.change(
      suppliers.id,
      [
        {
          id: row,
          values: { Name: 'Mill and Sons' },
          provenance: { kind: 'estimated', basis: 'said' },
        },
      ],
      { actor: alpha },
    )
    writeFileSync(
      join(m.dir, 'scripts', 'count', 'run.js'),
      'export default async () => ({ orders: 1 })',
    )
    const y = yours(world, m.id)
    expect(y.files).toEqual([{ path: 'scripts/count/run.js', state: 'changed' }])
    expect(y.rows.map((r) => [r.table, r.key, r.name])).toEqual([
      ['Suppliers', 'mill', 'Mill and Sons'],
    ])
    await takeBack(world, m.id, { kind: 'file', path: 'scripts/count/run.js' }, ctx)
    await takeBack(world, m.id, { kind: 'row', table: 'Suppliers', key: 'mill' }, ctx)
    expect(yours(world, m.id)).toMatchObject({ files: [], rows: [] })
    expect(world.records.list(suppliers.id)[0]?.values.name).toBe('Mill & Co')
    // a setup row the person removes stays removed through an update
    world.records.remove(suppliers.id, [row], ctx)
    await update(
      world,
      m.name,
      kitAt(
        '0.1.1',
        (x) => x,
        'Suppliers:\n  - { key: mill, values: { Name: Mill & Co, Email: me@mill.example } }\n',
      ),
      ctx,
    )
    expect(world.records.list(suppliers.id)).toEqual([])
  })

  it('turns a relation into a list when the kit’s newer version says many, keeping each row’s pointer', async () => {
    const m = await install(
      world,
      kitAt('0.1.0', (x) => x),
      ctx,
    )
    const orders = world.shape.table('Orders') as { id: string }
    const suppliers = world.shape.table('Suppliers') as { id: string }
    const [s1] = world.records.add(
      suppliers.id,
      [{ values: { Name: 'Mill' }, provenance: { kind: 'estimated', basis: 'a guess' } }],
      { actor: alpha },
    )
    world.records.add(
      orders.id,
      [
        {
          values: { Item: 'Flour', Supplier: s1 },
          provenance: { kind: 'estimated', basis: 'a guess' },
        },
      ],
      { actor: alpha },
    )
    const newer = kitAt('0.2.0', (x) =>
      x.replace(
        '{ name: Supplier, kind: relation, relates_to: Suppliers }',
        '{ name: Supplier, kind: relation, relates_to: Suppliers, many: true }',
      ),
    )
    await update(world, m.name, newer, ctx)
    expect(world.shape.table('Orders')?.fields.find((f) => f.name === 'Supplier')?.many).toBe(true)
    expect(world.records.list(orders.id)[0]?.values.supplier).toEqual([s1])
  })
})
