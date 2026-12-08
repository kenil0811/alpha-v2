// Signed packs, on a throwaway key. Signing is not enforced (Kenil, 8 Dec): a pack goes in signed
// or not, and says which; one byte changed in a file is caught, and a list rewritten to agree with
// it leaves the pack unsigned; an installed connector changed afterwards stops loading.
import { execFileSync } from 'node:child_process'
import { createHash, generateKeyPairSync } from 'node:crypto'
import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  loadSet,
  pack as packConnector,
  STANDARD_DIR,
  unpack as unpackConnector,
} from './connectors/discover.ts'
import { installPack, pack, unpack } from './modules/packs.ts'
import { signPack } from './signing.ts'
import { World } from './world/world.ts'

const KIT = join(import.meta.dirname, 'modules', 'test-kit')
const EXTRA = join(STANDARD_DIR, '..', 'connectors-extra')
const pair = () => {
  const k = generateKeyPairSync('ed25519')
  return {
    privatePem: k.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
    publicPem: k.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
  }
}
const mine = pair()
const someoneElse = pair()
const off = { developer: false, key: mine.publicPem }

let home: string
let world: World
const ctx = { actor: { kind: 'system' as const } }
beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-signing-'))
  world = await World.open(join(home, 'tenants', 't_test'))
})
afterEach(() => {
  world.close()
  rmSync(home, { recursive: true, force: true })
})

describe('kit packs', () => {
  it('go in signed or not, and say which: another key’s signature is no signature', async () => {
    const kits = join(home, 'kits')
    const unsigned = pack(KIT, join(home, 'out'))
    expect(unpack(unsigned, kits, off).signed).toBe(false)
    const other = signPack(pack(KIT, join(home, 'other')), someoneElse.privatePem)
    expect(unpack(other, kits, off).signed).toBe(false)
    const signed = signPack(pack(KIT, join(home, 'signed')), mine.privatePem)
    expect(unpack(signed, kits, off).signed).toBe(true)
    expect((await installPack(world, unsigned, kits, ctx, off)).words).toBe(
      'Installed Bakery 0.1.0, its workflows paused.',
    )
  })

  it('refuse one byte changed in a file; a list rewritten to agree leaves it unsigned', () => {
    const signed = signPack(pack(KIT, join(home, 'out')), mine.privatePem)
    const open = join(home, 'open')
    mkdirSync(open)
    execFileSync('tar', ['-xzf', signed, '-C', open])
    appendFileSync(join(open, 'kit', 'NOTES.md'), ' ')
    const changed = join(home, 'changed.alphakit')
    execFileSync('tar', ['-czf', changed, '-C', open, 'PACK.json', 'SIGNATURE', 'kit'])
    expect(() => unpack(changed, join(home, 'kits'), off)).toThrow(/not as it was packed/)
    // its list made to agree with the changed file: the signature no longer does
    const list = JSON.parse(readFileSync(join(open, 'PACK.json'), 'utf8'))
    list.files['NOTES.md'] = createHash('sha256')
      .update(readFileSync(join(open, 'kit', 'NOTES.md')))
      .digest('hex')
    writeFileSync(join(open, 'PACK.json'), JSON.stringify(list))
    execFileSync('tar', ['-czf', changed, '-C', open, 'PACK.json', 'SIGNATURE', 'kit'])
    expect(unpack(changed, join(home, 'kits'), off).signed).toBe(false)
  })
})

describe('connector packs', () => {
  it('go in signed or not; one changed after it was added stops loading', async () => {
    const dir = join(home, 'connectors')
    const unsigned = await packConnector(join(EXTRA, 'linkedin'), join(home, 'out'))
    const { dir: installed } = unpackConnector(unsigned, dir)
    const first = await loadSet(dir, [], off)
    expect([first.connectors.map((c) => c.manifest.name), first.failed]).toEqual([['linkedin'], []])
    for (const c of first.connectors)
      (c as { remote?: { process: { close(): void } } }).remote?.process.close()
    appendFileSync(join(installed, 'src', 'index.ts'), '\n// changed\n')
    const after = await loadSet(dir, [], off)
    expect(after.connectors).toEqual([])
    expect(after.failed[0]?.why).toMatch(/src\/index.ts changed since it was installed/)
    const dev = await loadSet(dir, [], { developer: true, key: mine.publicPem })
    expect(dev.connectors.map((c) => c.manifest.name)).toEqual(['linkedin'])
    for (const c of dev.connectors)
      (c as { remote?: { process: { close(): void } } }).remote?.process.close()
  }, 60_000)
})
