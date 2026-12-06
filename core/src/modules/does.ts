// What a step does, kept up with its code (rule W9): its `does` are Alpha's words about a script,
// so a step whose script was kept after its workflow's file has words older than what it runs. Kept
// again with the same words, the workflow is refused; a build's Ready waits until it is kept again.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Refused } from '../world/kinds.ts'
import type { Module } from '../world/shape/index.ts'
import type { World } from '../world/world.ts'
import { type AutomationFile, automations, isWorkflowFile, parseAutomation } from './automations.ts'
import { keptAfter, keptText } from './git.ts'

const says = (s: { does: string[] }) => s.does.join('\n').trim()

// The steps of a workflow whose script was kept after its file was.
async function behind(dir: string, rel: string, a: AutomationFile): Promise<string[]> {
  const out: string[] = []
  for (const s of a.steps)
    if (s.runs && (await keptAfter(dir, s.runs.script, rel))) out.push(s.name)
  return out
}

const named = (steps: string[]) =>
  steps.length === 1 ? `${steps[0]}'s script` : `The scripts of ${steps.join(' and ')}`

// At keep: a workflow kept with a step's words unchanged, though its script changed since.
export async function refuseDoesBehind(module: Module, rel: string, text: string): Promise<void> {
  if (!isWorkflowFile(rel)) return
  const before = await keptText(module.dir, rel)
  if (!before) return
  let was: AutomationFile
  try {
    was = parseAutomation(before, rel)
  } catch {
    return
  }
  const now = parseAutomation(text, rel)
  const same = (await behind(module.dir, rel, now)).filter((n) => {
    const s = now.steps.find((x) => x.name === n)
    const p = was.steps.find((x) => x.name === n)
    return s && p && says(s) === says(p)
  })
  if (same.length)
    throw new Refused(
      `${named(same)} changed since ${now.name} was kept: say what ${same.join(' and ')} ${same.length === 1 ? 'does' : 'do'} now, in ${same.length === 1 ? 'its' : 'their'} does, and keep ${rel} again.`,
    )
}

// At Ready: every workflow of the modules a build kept in, whose steps' words are older than their
// scripts.
export async function doesBehind(world: World, modules: string[]): Promise<string[]> {
  const out: string[] = []
  for (const a of automations(world).filter(
    (x) => x.module && modules.includes(x.module) && isWorkflowFile(x.file),
  )) {
    const m = world.shape.module(a.module as string)
    if (!m) continue
    let file: AutomationFile
    try {
      file = parseAutomation(readFileSync(join(m.dir, a.file), 'utf8'), a.file)
    } catch {
      continue
    }
    const steps = await behind(m.dir, a.file, file)
    if (steps.length)
      out.push(
        `${named(steps)} changed after ${a.file} was kept: keep it again with what ${steps.join(' and ')} ${steps.length === 1 ? 'does' : 'do'} now.`,
      )
  }
  return out
}
