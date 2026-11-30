// Tabs on every row, step 5: custom components are one set for the whole Alpha (Kenil, 30 Nov):
// a kit's join it on install, a clashing one is refused, Alpha keeps one from any module within the
// page walls, every page is drawn with them, and a module packed as a kit takes along the ones its
// pages use.
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { componentsOf, componentsUsedBy } from '../pages/components.ts'
import { pageDocument } from '../pages/pages.ts'
import { World } from '../world/world.ts'
import { keep } from './keep.ts'
import { install } from './kits/index.ts'

const KITS = join(import.meta.dirname, '..', '..', '..', 'journeys', 'fixtures', 'kits')
const ctx = { actor: { kind: 'person' as const, id: 'u_1' }, user: 'u_1' }
let home: string
let world: World

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-tabs-5-'))
  world = await World.open(join(home, 'tenants', 't_test'))
  await install(world, join(KITS, 'ledger-tabs'), ctx)
})
afterEach(() => {
  world.close()
  rmSync(home, { recursive: true, force: true })
})

const module = (name: string) => {
  const m = world.shape.modules().find((x) => x.name === name)
  if (!m) throw new Error(`no ${name}`)
  return m
}
const good = (name: string) =>
  `// No standard block draws ${name}.\nalphaKit.component('${name}', (d, kit) => kit.el('div', { class: 'ak-card' }))`

describe('custom components, one set for the whole Alpha', () => {
  it('takes a kit’s components into the set, and draws every page with them', async () => {
    expect(componentsOf(world).map((c) => c.name)).toEqual(['timeline'])
    await install(world, join(KITS, 'pipeline-tabs'), ctx)
    // Pipeline's page is drawn with Ledger's timeline too: any module reuses any component
    const doc = pageDocument(
      module('Pipeline'),
      'deals',
      undefined,
      undefined,
      undefined,
      undefined,
      componentsOf(world),
    )
    expect(doc).toContain("alphaKit.component('timeline'")
  })

  it('refuses a kit that brings a component of the same name with other code', async () => {
    const kit = join(home, 'clash')
    cpSync(join(KITS, 'pipeline-tabs'), kit, { recursive: true })
    cpSync(join(KITS, 'ledger-tabs', 'components'), join(kit, 'components'), { recursive: true })
    writeFileSync(join(kit, 'components', 'timeline.js'), good('timeline'))
    await expect(install(world, kit, ctx)).rejects.toThrow(/already has with other code/)
  })

  it('keeps one Alpha makes in the set, from any module, only within the page walls', async () => {
    await keep(world, module('Ledger'), 'components/stages.js', good('stages'), ctx)
    expect(componentsOf(world).map((c) => c.name)).toEqual(['stages', 'timeline'])
    await expect(
      keep(
        world,
        module('Ledger'),
        'components/loud.js',
        `alphaKit.component('loud', () => { n.style.color = 'red' })`,
        ctx,
      ),
    ).rejects.toThrow(/look alone/)
    await expect(
      keep(world, module('Ledger'), 'components/deep/x.js', good('x'), ctx),
    ).rejects.toThrow(/one file/)
  })

  it('knows which components a module’s pages use, to pack them with it', () => {
    expect(componentsUsedBy(world, ['{ timeline: { items } }']).map((c) => c.name)).toEqual([
      'timeline',
    ])
    expect(componentsUsedBy(world, ['{ stats: [] }'])).toEqual([])
  })
})
