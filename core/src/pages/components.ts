// Custom components (tabs on every row, step 5), one set for the whole Alpha (Kenil, 30 Nov: common
// across everything, so any module's page reuses any; nothing in the window lists them). Each is
// components/<name>.js in the tenant's folder, registering one kind of block on the page kit.
// Alpha adds one from any module it works in; a kit's join the set when it is installed or updated,
// a name another component already has, with other code, refused in words; packing a module as a
// kit takes along the ones its pages use. Every one is held by the page walls (componentProblems).
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { componentProblems } from '@alpha/kit-sdk'
import { Refused } from '../world/kinds.ts'
import type { World } from '../world/world.ts'

export interface Component {
  name: string
  code: string
  at: string
}

const NAME = /^[a-z][a-z0-9-]*$/
const folder = (world: World) => join(world.paths.dir, 'components')

export function componentsOf(world: World): Component[] {
  const dir = folder(world)
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((f) => f.endsWith('.js') && NAME.test(f.slice(0, -3)))
    .sort()
    .map((f) => ({
      name: f.slice(0, -3),
      code: readFileSync(join(dir, f), 'utf8'),
      at: statSync(join(dir, f)).mtime.toISOString(),
    }))
}

// One component kept, within the page walls; a component of that name is replaced.
export function keepComponent(world: World, name: string, code: string): void {
  if (!NAME.test(name)) throw new Refused(`A component's name is small letters, digits and dashes.`)
  const problems = componentProblems(`components/${name}.js`, code)
  if (problems.length) throw new Refused(problems.join(' '))
  mkdirSync(folder(world), { recursive: true })
  writeFileSync(join(folder(world), `${name}.js`), code)
}

// A kit's components, read from its folder.
export function kitComponents(kitDir: string): { name: string; code: string }[] {
  const dir = join(kitDir, 'components')
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((f) => f.endsWith('.js'))
    .map((f) => ({ name: f.slice(0, -3), code: readFileSync(join(dir, f), 'utf8') }))
}

// Before a kit installs or updates: a component it brings whose name another already has, with
// other code, is refused, so no page of another module is drawn by code it was not made with.
export function refuseComponentClashes(world: World, kitDir: string, kit: string): void {
  const have = new Map(componentsOf(world).map((c) => [c.name, c.code]))
  const clash = kitComponents(kitDir).filter((c) => have.has(c.name) && have.get(c.name) !== c.code)
  if (clash.length)
    throw new Refused(
      `${kit} brings the component${clash.length === 1 ? '' : 's'} ${clash.map((c) => c.name).join(', ')}, which this Alpha already has with other code: rename ${clash.length === 1 ? 'it' : 'them'} in the kit.`,
    )
}

// A kit's components joined to the set, once it is installed or updated.
export function takeKitComponents(world: World, kitDir: string): void {
  for (const c of kitComponents(kitDir)) keepComponent(world, c.name, c.code)
}

// The components a module's pages use: those whose block one of them names ({ timeline: … }).
export function componentsUsedBy(world: World, pages: string[]): Component[] {
  return componentsOf(world).filter((c) => {
    const used = new RegExp(`[{,]\\s*['"]?${c.name}['"]?\\s*:`)
    return pages.some((html) => used.test(html))
  })
}
