// A journey's checks on agents' automations and the tasks they open.
import { z } from 'zod'
import { agentAutomations, scriptOfOne } from '../modules/automations.ts'
import { CHIEF } from '../world/agents/index.ts'
import { all } from '../world/db.ts'
import type { World } from '../world/world.ts'

export const AutomationChecks = [
  z.object({
    automation: z.object({
      agent: z.string(),
      count: z.number().optional(),
      check: z.boolean().optional(),
    }),
  }),
  z.object({ last_run_words: z.object({ agent: z.string(), matches: z.string() }) }),
  z.object({
    task: z.object({
      title: z.string(),
      state: z.string().optional(),
      count: z.number().optional(),
    }),
  }),
  // the tasks whose title fits a pattern, due on a day when it says one: so many of them
  z.object({
    task_like: z.object({ title: z.string(), due: z.string().optional(), count: z.number() }),
  }),
] as const

const agentId = (world: World, name: string) => world.agents.byName(name)?.id ?? CHIEF

export function automationCheck(check: object, world: World) {
  if ('task_like' in check) {
    const { title, due, count } = check.task_like as { title: string; due?: string; count: number }
    const found = world.tasks
      .list()
      .filter((t) => new RegExp(title, 'i').test(t.title) && (!due || t.due?.slice(0, 10) === due))
    return {
      check: `${count} task(s) like /${title}/${due ? ` due ${due}` : ''}`,
      ok: found.length === count,
      saw: found.map((t) => `${t.title} (${t.due?.slice(0, 10) ?? 'no due'})`).join('; ') || 'none',
    }
  }
  if ('automation' in check) {
    const c = check.automation as { agent: string; count?: number; check?: boolean }
    const list = agentAutomations(world, agentId(world, c.agent))
    const ok =
      (c.count === undefined || list.length === c.count) &&
      (c.check === undefined || list.some((s) => !!scriptOfOne(s) === c.check))
    return {
      check: `${c.agent} keeps ${c.count ?? 'some'} automation(s)${c.check === undefined ? '' : c.check ? ' with a check' : ' with no check'}`,
      ok,
      saw:
        list.map((s) => `${s.name} (${scriptOfOne(s) ? 'check' : 'no check'})`).join(', ') ||
        'none',
    }
  }
  if ('last_run_words' in check) {
    const c = check.last_run_words as { agent: string; matches: string }
    const ids = agentAutomations(world, agentId(world, c.agent)).map((s) => s.id)
    const words =
      all<{ words: string | null }>(
        world.db,
        `SELECT words FROM runs WHERE automation_id IN (${ids.map(() => '?').join(', ')}) ORDER BY started_at DESC LIMIT 1`,
        ...ids,
      )[0]?.words ?? ''
    return {
      check: `${c.agent}'s last run matches /${c.matches}/`,
      ok: new RegExp(c.matches, 'i').test(words),
      saw: words,
    }
  }
  const c = (check as { task: { title: string; state?: string; count?: number } }).task
  const found = world.tasks.list().filter((t) => t.title === c.title)
  const newest = [...found].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).at(0)
  return {
    check: `the task ${c.title}${c.state ? ` is ${c.state}` : ''}${c.count === undefined ? '' : `, ${c.count} of them`}`,
    ok:
      (c.count === undefined || found.length === c.count) &&
      (c.state === undefined || newest?.state === c.state),
    saw: found.length ? `${found.length}, the newest ${newest?.state}` : 'none',
  }
}
