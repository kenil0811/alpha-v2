// A journey's kit step: a kit installed from a folder (signed with the journey's own key where it
// says so) or a newer version of one already there, its automations on as the step says; its
// files' {site} said as the journey's made-up site.

import { automations, setAutomationState } from '../modules/automations.ts'
import { install, readKit, update } from '../modules/kits/index.ts'
import type { Module } from '../world/shape/index.ts'
import type { World } from '../world/world.ts'
import { installSigned } from './signed.ts'
import { filledCopy } from './site.ts'

export interface KitStep {
  from: string
  automations: 'on' | 'paused' | string[]
  signed?: boolean | undefined
  update?: boolean | undefined
}

// What it did, in words; a kit the core refuses throws its refusal.
export async function kitStep(
  world: World,
  step: KitStep,
  from: string,
  home: string,
  user: string,
  site?: string, // the made-up site, which its files may say as {site}
): Promise<string> {
  const person = { actor: { kind: 'person' as const, id: user }, user }
  const name = readKit(from).manifest.name
  if (site) from = filledCopy(from, site, /\.(ya?ml|md|js|json)$/)
  if (step.update) await update(world, name, from, person)
  const m = step.update
    ? (world.shape.ownModule(name) as Module)
    : step.signed
      ? await installSigned(world, from, home, person)
      : await install(world, from, person)
  const on = step.automations
  for (const a of automations(world, m.id))
    setAutomationState(
      world,
      a.id,
      Array.isArray(on) ? (on.includes(a.name) ? 'on' : 'paused') : on,
      user,
    )
  return `${step.update ? 'Updated to' : 'Installed'} the kit ${step.from}, ${Array.isArray(on) ? `${on.join(', ')} on` : `its automations ${on}`}`
}
