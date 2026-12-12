// What a pack is, before it goes in (the 8 Dec plan, calls 12 and 13; fewer words on Kenil's look):
// its name and version, what it is in its own description, whether it is signed, the version here
// now when it updates one, and what Import would refuse instead, such as a module it reads that is
// not here. Nothing of it is kept.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { PackLookView } from '../api/export-types.ts'
import type { ConnectorService } from '../connectors/service.ts'
import { Refused } from '../world/kinds.ts'
import type { World } from '../world/world.ts'
import { readKit } from './kits/index.ts'
import { checked } from './kits/read.ts'
import { packThere, unpack } from './packs.ts'
import { refuseClashes } from './shipped.ts'
import { keepsWords, wouldStart } from './starts-keeping.ts'

export function packLook(
  world: World,
  file: string,
  connectors?: ConnectorService | null,
): PackLookView {
  const kits = mkdtempSync(join(tmpdir(), 'alpha-look-'))
  try {
    const { name, version, dir, signed } = unpack(file, kits, { developer: false })
    const { manifest } = readKit(dir)
    let there: ReturnType<typeof packThere> = null
    let refused: string | null = null
    try {
      there = packThere(world, name, version)
      if (!there && (world.shape.ownModule(name) ?? world.shape.module(name)))
        throw new Refused(`There is already a module called ${name}.`)
      checked(dir, world)
      refuseClashes(world, join(dir, 'agents'), there?.module ?? null, name)
    } catch (err) {
      if (!(err instanceof Refused)) throw err
      refused = err.message
    }
    return {
      name,
      version,
      about: manifest.description ?? null,
      signed,
      there: there?.version ?? null,
      same: !!there?.same,
      refused,
      keeps: wouldStart(connectors, world, manifest.uses).map(keepsWords),
    }
  } finally {
    rmSync(kits, { recursive: true, force: true })
  }
}
