import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type Connector, MemorySecrets, FIELD_KINDS as SDK_KINDS } from '@alpha/connector-sdk'
import { FIELD_KINDS as KIT_KINDS } from '@alpha/kit-sdk'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { World } from '../world/world.ts'
import {
  addFolder,
  checkFolder,
  loadConnector,
  loadSet,
  offeredHere,
  pack,
  removeFolder,
  STANDARD_DIR,
  unpack,
} from './discover.ts'
import { ConnectorService } from './service.ts'

const EXTRA = join(STANDARD_DIR, '..', 'connectors-extra')
// these packs are unsigned: the developer switch is on (signing is tested in signing.test.ts)
let dir: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'alpha-discover-'))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('connectors found in their folders', () => {
  it('keeps the kit API’s field kinds and the connector SDK’s the same list', () => {
    expect([...SDK_KINDS]).toEqual([...KIT_KINDS])
  })

  it('loads the standard set from the repository, without LinkedIn', async () => {
    const { connectors, failed } = await loadSet(STANDARD_DIR)
    expect(failed).toEqual([])
    expect(connectors.map((c) => c.manifest.name)).toEqual([
      'browsing',
      'apps',
      'ai-work',
      'folder',
      'gmail',
      'google',
      'calendar',
      'contacts',
      'outlook',
      'quickbooks',
    ])
  })

  it('says which folder did not load and why, and goes on', async () => {
    mkdirSync(join(dir, 'broken'))
    writeFileSync(join(dir, 'broken', 'package.json'), '{"name":"broken","main":"index.js"}')
    writeFileSync(
      join(dir, 'broken', 'index.js'),
      'export const connector = { manifest: { name: "broken" } }',
    )
    mkdirSync(join(dir, 'nothing'))
    writeFileSync(join(dir, 'nothing', 'package.json'), '{"name":"nothing","main":"index.js"}')
    writeFileSync(join(dir, 'nothing', 'index.js'), 'export const other = 1')
    mkdirSync(join(dir, 'notes')) // no package.json: not a connector folder, skipped
    const { connectors, failed } = await loadSet(dir)
    expect(connectors).toEqual([])
    expect(failed.map((f) => [f.folder.split('/').at(-1), f.why])).toEqual([
      ['broken', expect.stringMatching(/manifest\.title/)],
      ['nothing', 'its entry exports no connector (export const connector)'],
    ])
    expect(await checkFolder(join(dir, 'broken'))).toContainEqual(
      expect.stringMatching(/manifest\.auth/),
    )
  })

  it('refuses a name already loaded, or one the model’s own servers use', async () => {
    const { connectors } = await loadSet(STANDARD_DIR)
    await expect(loadConnector(join(STANDARD_DIR, 'gmail'), ['gmail'])).rejects.toThrow(
      /gmail is loaded already/,
    )
    const world = await World.open(join(dir, 'tenant'))
    const svc = new ConnectorService(world, { secrets: new MemorySecrets(), known: connectors })
    const gmail = connectors.find((c) => c.manifest.name === 'gmail')
    expect(() =>
      svc.add({ ...gmail, manifest: { ...gmail?.manifest, name: 'alpha' } } as never),
    ).toThrow(/cannot be called alpha/)
    expect(() => svc.drop('nothing')).toThrow(/no connector called nothing/)
    world.close()
  }, 30_000) // it loads the whole standard set, each in a process of its own, twice

  it('packs LinkedIn, unpacks it beside the kits with the SDK linked, and loads it', async () => {
    const file = await pack(join(EXTRA, 'linkedin'), dir)
    expect(file.endsWith('/linkedin-1.3.3.alphaconnector')).toBe(true)
    const home = join(dir, 'connectors')
    const { name, dir: unpacked } = unpack(file, home)
    expect(name).toBe('linkedin')
    expect(unpacked).toBe(join(home, 'linkedin'))
    // one SDK and one zod: linked to the core's own copies, never a second copy inside
    expect(
      lstatSync(join(unpacked, 'node_modules', '@alpha', 'connector-sdk')).isSymbolicLink(),
    ).toBe(true)
    expect(lstatSync(join(unpacked, 'node_modules', 'zod')).isSymbolicLink()).toBe(true)
    const [linkedin] = await loadConnector(unpacked)
    expect(linkedin?.manifest.name).toBe('linkedin')
    // added by an older Alpha, whose folder is gone since: it starts with this one's own SDK
    const sdk = join(unpacked, 'node_modules', '@alpha', 'connector-sdk')
    rmSync(sdk)
    symlinkSync(join(dir, 'an-older-release', 'connector-sdk'), sdk)
    const { connectors } = await loadSet(home, [], { developer: true })
    expect(connectors.map((c) => c.manifest.name)).toEqual(['linkedin'])
    // a server offers it too: its person signs in, and it reads, on their own computer
    const on = (c: Connector, hosted: boolean) => offeredHere(c, { plugins: [], hosted })
    expect(connectors.every((c) => on(c, true))).toBe(true)
    const mac = (await loadSet(STANDARD_DIR)).connectors.find((c) => c.manifest.auth === 'system')
    expect(mac && on({ ...mac, manifest: { ...mac.manifest, runs: 'server' } }, true)).toBe(false)
    removeFolder(home, 'linkedin')
    expect(existsSync(unpacked)).toBe(false)
  }, 30_000) // it packs with the package manager, which takes a while on a busy Mac

  it('adds a folder as a copy Alpha keeps, and refuses one that is not a connector', async () => {
    const home = join(dir, 'connectors')
    const added = await addFolder(join(EXTRA, 'linkedin'), home)
    expect(added.dir).toBe(join(home, 'linkedin'))
    expect(existsSync(join(added.dir, 'src', 'index.ts'))).toBe(true)
    mkdirSync(join(dir, 'notes'))
    writeFileSync(join(dir, 'notes', 'package.json'), '{"name":"notes"}')
    await expect(addFolder(join(dir, 'notes'), home)).rejects.toThrow(/not a connector/)
    expect(() => unpack(join(dir, 'notes', 'package.json'), home)).toThrow(/not a connector pack/)
  })
})
