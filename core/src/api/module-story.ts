// What happens in a module, for its Setup (the kit format's What happens; ui-rules M11; Kenil, 14 Dec:
// eleven workflows in a row were too much to follow): as its module.yaml tells it, or, where it does
// not, made from its workflows as they are: each that starts by itself is a step, and what one asks of
// the person is a step of theirs. A row's button is no step: somebody pressed it.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Story, triggersOf } from '@alpha/kit-sdk'
import { parse } from 'yaml'
import { type Automation, automations, onSchedule, whenWords } from '../modules/automations.ts'
import { waitingOn } from '../modules/runs/asks.ts'
import type { Module, Table } from '../world/shape/index.ts'
import type { World } from '../world/world.ts'
import type { ModuleStory, StoryStep } from './module-story-types.ts'
import { atWork } from './story-work.ts'
import { fileOfWorkflow, linksOf, stepsOf } from './workflow-view.ts'

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

// The rows a link names one by one; more open the table whole.
const NAMED = 50

function told(m: Module): Story | null {
  const file = join(m.dir, 'module.yaml')
  if (!existsSync(file)) return null
  try {
    const raw = (parse(readFileSync(file, 'utf8')) as Record<string, unknown> | null)?.story
    const got = raw ? Story.safeParse(raw) : null
    return got?.success ? got.data : null
  } catch {
    return null
  }
}

function rowsAt(world: World, t: Table, where: Record<string, string[]>, says: string) {
  const on = Object.entries(where).map(
    ([k, any]) => [t.fields.find((f) => f.key === k || f.name === k)?.slug, any] as const,
  )
  if (on.some(([slug]) => !slug)) return null
  const ids = world.records
    .list(t.id)
    .filter(
      (r) =>
        !r.goneAt &&
        on.every(([slug, any]) => any.some((c) => same(c, String(r.values[slug as string] ?? '')))),
    )
    .map((r) => r.id)
  return {
    n: ids.length,
    words: says.replace('{n}', String(ids.length)),
    href: !ids.length
      ? null
      : `#/table/${t.id}${ids.length <= NAMED ? `?only=${ids.join(',')}` : ''}`,
  }
}

// The workflow a step of the story names, and its step where it names one: Find jobs: Filter.
function doer(flows: Automation[], name: string): { id: string; step: string | null } | null {
  const whole = flows.find((a) => same(a.name, name))
  if (whole) return { id: whole.id, step: null }
  for (const a of flows) {
    const s = a.steps.find((x) => same(`${a.name}: ${x.name}`, name))
    if (s) return { id: a.id, step: s.name }
  }
  return null
}

type Told = StoryStep & { by: { id: string; step: string | null }[] }

export function storyOf(world: World, m: Module): ModuleStory | null {
  const flows = automations(world, m.id)
  const story = told(m)
  const steps = story
    ? story.steps.map((s): Told => {
        const t = s.now ? world.shape.ownTable(m.id, s.now.table) : undefined
        const by = s.does.flatMap((n) => doer(flows, n) ?? [])
        return {
          name: s.name,
          you: s.you,
          when: s.when ?? null,
          says: s.says ?? null,
          by,
          does: [...new Set(by.map((x) => x.id))],
          change: s.change.flatMap((n) => {
            const c = world.shape.ownTable(m.id, n)
            return c ? [{ id: c.id, name: c.name }] : []
          }),
          now: t && s.now ? rowsAt(world, t, s.now.where, s.now.says) : null,
          work: null,
        }
      })
    : made(world, m, flows)
  if (!steps.length) return null
  const mine = flows.filter((a) => steps.some((s) => s.does.includes(a.id)))
  // each thing at work lights one step: the one that names its step, else the first its workflow does
  // that is Alpha's
  for (const w of mine.flatMap((a) => atWork(world, a))) {
    const of = steps.filter((s) => s.does.includes(w.automation))
    const at =
      of.find((s) => s.by.some((b) => b.id === w.automation && b.step && b.step === w.step)) ??
      of.find((s) => !s.you) ??
      of[0]
    if (!at) continue
    const { automation: _a, step: _s, ...work } = w
    at.work = at.work
      ? {
          rows: [...at.work.rows, ...work.rows],
          done: at.work.done ?? work.done,
          next: at.work.next + work.next,
          task: at.work.task ?? work.task,
        }
      : work
  }
  const first = steps.find((s) => s.does.length)?.does ?? []
  return {
    title: story?.title ?? `What happens in ${m.name}`,
    told: !!story,
    starts: mine.filter((a) => first.includes(a.id) || onSchedule(a.trigger)).map((a) => a.id),
    steps: steps.map(({ by: _by, ...s }) => s),
  }
}

// Told from its workflows, where its module tells nothing.
function made(world: World, m: Module, flows: Automation[]): Told[] {
  return inOrder(world, m.id, flows.filter(byItself)).flatMap((a): Told[] => {
    const own = stepsOf(a, fileOfWorkflow(world, a))
    const change = [
      ...new Set(own.flatMap((s) => [s.reads, s.lines?.table].filter((x): x is string => !!x))),
    ].flatMap((n) => {
      const t = world.shape.ownTable(m.id, n)
      return t ? [{ id: t.id, name: t.name }] : []
    })
    const works: Told = {
      name: a.name,
      you: false,
      when: whenWords(a.trigger),
      says: a.description,
      by: [{ id: a.id, step: null }],
      does: [a.id],
      change,
      now: null,
      work: null,
    }
    return [
      ...(own[0]?.asks ? [] : [works]),
      ...own
        .filter((s) => s.asks)
        .map((s): Told => {
          const n = waitingOn(world, a.id, s.name).length
          return {
            name: s.name,
            you: true,
            when: null,
            says: s.does.join(' ') || null,
            by: [{ id: a.id, step: s.name }],
            does: [a.id],
            change: [],
            now: { n, words: `${n} waiting`, href: null },
            work: null,
          }
        }),
    ]
  })
}

const byItself = (a: Automation) => triggersOf(a.trigger).some((t) => !('row' in t))

// Each workflow after the ones that hand it its rows, the rest as they were made.
function inOrder(world: World, module: string, flows: Automation[]): Automation[] {
  const links = linksOf(world, module)
  const out: Automation[] = []
  const left = [...flows]
  while (left.length) {
    // one that waits on none still to come; where they go round in a ring, the first of them
    const at = left.findIndex(
      (a) => !links.some((l) => l.to.id === a.id && left.some((x) => x.id === l.from.id)),
    )
    out.push(...left.splice(Math.max(at, 0), 1))
  }
  return out
}
