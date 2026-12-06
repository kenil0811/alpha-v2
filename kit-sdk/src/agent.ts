// An agent a kit carries (api 3), in agents/<key>/: AGENT.md with its name, title, description
// and model on top and its instructions below, beside skills/, files/, automations/ and the checks/
// its automations run, the same
// folder an agent has in a firm. Alpha's own agents ship in the same format.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'
import { z } from 'zod'
import { AutomationFront, triggersOf } from './automation.ts'
import { key, part } from './words.ts'

export const AgentHead = part(
  z.object({
    key: key(
      z
        .string()
        .regex(/^[a-z0-9][a-z0-9-]*$/)
        .optional(),
      "Its lasting name in its source, so an update finds it; left out, its folder's name.",
    ),
    name: key(z.string().min(1), 'What people call it, as its avatar says it.'),
    title: key(z.string().min(1), 'Its job in a few words: Learns how you work.'),
    description: key(
      z.string().min(1),
      'When to use it: every agent reads this to decide whom to ask.',
    ),
    model: key(
      z.string().optional(),
      "The model it runs on, one Alpha knows; left out, the desk's.",
      'its work needs a different model from the rest (a quick reader, a careful judge).',
    ),
  }),
  {
    title: 'An agent',
    description:
      "One of the team a kit carries, in agents/<key>/: AGENT.md with its name, title, description and model on top and its instructions below, beside skills/, files/, automations/ (its routines, on a clock: An agent's routine) and rules.yaml (its own lines). Alpha's own agents ship the same way.",
    when: "the kit's work needs a teammate with knowledge of its own, asked by others or woken by the module's automations. Work that only needs judgement wakes the Chief of staff instead.",
  },
)
export type AgentHead = z.infer<typeof AgentHead>

export interface ShippedAgent {
  key: string
  dir: string
  head: AgentHead
  instructions: string
}

// AGENT.md read: its head and its instructions, or what is wrong with it.
export function readAgent(dir: string, folder: string): ShippedAgent | string {
  const file = join(dir, 'AGENT.md')
  if (!existsSync(file)) return `${folder} has no AGENT.md.`
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(readFileSync(file, 'utf8'))
  if (!m)
    return `${folder}/AGENT.md has no head: its name, title and description between --- lines.`
  let raw: unknown
  try {
    raw = parse(m[1] as string)
  } catch (err) {
    return `${folder}/AGENT.md's head is not YAML: ${err instanceof Error ? err.message : String(err)}`
  }
  const head = AgentHead.safeParse(raw)
  if (!head.success) return `${folder}/AGENT.md's head is not right: ${z.prettifyError(head.error)}`
  const instructions = (m[2] as string).trim()
  if (!instructions) return `${folder}/AGENT.md has no instructions under its head.`
  return { key: head.data.key ?? folder, dir, head: head.data, instructions }
}

// Every agent in a folder of agent folders (a kit's agents/, or Alpha's own), each read.
export function readAgents(root: string): (ShippedAgent | string)[] {
  if (!existsSync(root)) return []
  return readdirSync(root)
    .filter((f) => !f.startsWith('.') && statSync(join(root, f)).isDirectory())
    .sort()
    .map((f) => readAgent(join(root, f), f))
}

// What is wrong with the agents in a folder: each one's head, a model Alpha knows (when the list
// is given), a name and a key once each, and its skills' and automations' heads.
export function agentProblems(root: string, models?: string[]): string[] {
  const problems: string[] = []
  const names = new Set<string>()
  const keys = new Set<string>()
  for (const a of readAgents(root)) {
    if (typeof a === 'string') {
      problems.push(a)
      continue
    }
    const at = `The agent ${a.head.name}`
    if (names.has(a.head.name.toLowerCase())) problems.push(`Two agents are called ${a.head.name}.`)
    names.add(a.head.name.toLowerCase())
    if (keys.has(a.key)) problems.push(`Two agents are keyed ${a.key}.`)
    keys.add(a.key)
    if (/^chief( of staff)?$/i.test(a.head.name))
      problems.push(`${at}: the Chief of staff's name is taken.`)
    if (a.head.model && models && !models.includes(a.head.model))
      problems.push(`${at} runs on ${a.head.model}, which is not one of ${models.join(', ')}.`)
    const skills = join(a.dir, 'skills')
    for (const s of existsSync(skills) ? readdirSync(skills) : []) {
      const f = join(skills, s, 'SKILL.md')
      const front = existsSync(f) ? /^---\n([\s\S]*?)\n---/.exec(readFileSync(f, 'utf8')) : null
      const head = front ? (parse(front[1] as string) as Record<string, unknown> | null) : null
      if (!head?.name || !head.description)
        problems.push(`${at}'s skill ${s} needs a SKILL.md with a name and a description.`)
    }
    const automations = join(a.dir, 'automations')
    for (const s of existsSync(automations) ? readdirSync(automations) : []) {
      if (!s.endsWith('.md')) continue
      const fm = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(
        readFileSync(join(automations, s), 'utf8'),
      )
      const front = fm ? AutomationFront.safeParse(parse(fm[1] as string)) : null
      if (!front?.success) problems.push(`${at}'s automation ${s} is not right.`)
      else if (!(fm?.[2] ?? '').trim()) problems.push(`${at}'s automation ${s} has no brief.`)
      // an agent's own automations are routines, on a clock: what a changed row, a filed document
      // or a row reaching a state starts is its module's work, a step of a workflow
      else if (
        triggersOf(front.data.trigger).some((t) => 'changes' in t || 'filed' in t || 'becomes' in t)
      )
        problems.push(
          `${at}'s automation ${s} runs when a row changes, reaches a state or a document is filed: that is work its module starts, so it is a step of a workflow in the module's workflows/, waking ${a.key} (wakes: ${a.key}).`,
        )
      else if (typeof front.data.wakes === 'string')
        problems.push(
          `${at}'s automation ${s} names an agent to wake; its own automations wake it.`,
        )
    }
  }
  return problems
}
