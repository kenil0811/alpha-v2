// A journey's module that travels (the 8 Dec plan, step 1): laid down as made here, exported through
// Module details' routes as the window does (each file kept in the journey's Downloads, as the
// browser keeps it), brought in on a second Alpha, fresh and empty, through New module's routes (its
// pop-up's look, then Import), changed here and exported again. The second Alpha is a world, an
// engine and the window's routes of its own, made at its first import; its checks are judged on it.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { readAgents } from '@alpha/kit-sdk'
import { parse } from 'yaml'
import { buildServer } from '../api/server.ts'
import type { ExportView, ModuleView, PackLookView } from '../api/types.ts'
import { Engine } from '../engine/engine.ts'
import { automations, setAutomationAgent } from '../modules/automations.ts'
import { unpack } from '../modules/packs.ts'
import { buildTogether } from '../modules/trial.ts'
import type { User } from '../world/world.ts'
import { World } from '../world/world.ts'
import { buildCheck } from './build-checks.ts'
import { Check, judge } from './checks.ts'
import { AS_WINDOW } from './headers.ts'
import type { Travel } from './travel.ts'

type App = ReturnType<typeof buildServer>
type Saw = { check: string; ok: boolean; saw: string }
interface Alpha {
  world: World
  owner: User
  app: () => App
}
interface Other extends Alpha {
  engine: Engine
}
// what a journey's travel keeps between its steps: the other Alpha, the Export pop-up last shown
// here, the pop-up the other last showed and what its Import last said
interface State {
  home: string
  other: Other | null
  sent: ExportView | null
  look: PackLookView | null
  said: string
}
const states = new WeakMap<World, State>()
const stateOf = (world: World, home: string): State => {
  const known = states.get(world)
  if (known) return known
  const made: State = { home, other: null, sent: null, look: null, said: '' }
  states.set(world, made)
  return made
}

// The journey's Downloads: where the browser saves what Export module sends.
const downloads = (s: State) => join(s.home, 'Downloads')

export async function travelStep(
  step: Travel,
  here: Alpha & { home: string; base: string },
): Promise<{ ok: boolean; what: string }> {
  const s = stateOf(here.world, here.home)
  const { world, owner } = here
  const person = { actor: { kind: 'person' as const, id: owner.id }, user: owner.id }
  if (step.made) {
    // a copy, so the repository's folder is never written
    const dir = join(s.home, 'made', basename(step.made))
    cpSync(resolve(here.base, step.made), dir, { recursive: true })
    const m = await buildTogether(world, [dir], dir)
    const made: string[] = []
    for (const a of readAgents(join(dir, 'agents'))) {
      if (typeof a === 'string') throw new Error(a)
      const agent = world.agents.add({
        id: `ag_${a.key}`,
        name: a.head.name,
        title: a.head.title,
        description: a.head.description,
        model: a.head.model ?? null,
        madeBy: owner.id,
      })
      writeFileSync(join(world.agents.dirOf(agent.id), 'AGENT.md'), `${a.instructions.trim()}\n`)
      for (const w of automations(world, m.id).filter((x) => x.agent))
        setAutomationAgent(world, w.id, agent.id, owner.id)
      made.push(`the agent ${a.head.name}`)
    }
    const setup = existsSync(join(dir, 'setup.yaml'))
      ? (parse(readFileSync(join(dir, 'setup.yaml'), 'utf8')) as Record<
          string,
          { values: Record<string, unknown> }[]
        >)
      : {}
    for (const [name, rows] of Object.entries(setup)) {
      const t = world.shape.table(name)
      if (!t) throw new Error(`${step.made}'s setup names no table ${name}.`)
      world.records.add(
        t.id,
        rows.map((r) => ({ values: r.values, provenance: { kind: 'stated' as const } })),
        {
          ...person,
          byHand: {
            words: `Typed ${rows.length} row${rows.length === 1 ? '' : 's'} into ${t.name}`,
          },
        },
      )
      made.push(`${rows.length} setup row${rows.length === 1 ? '' : 's'}`)
    }
    const rules = existsSync(join(dir, 'rules.yaml'))
      ? (parse(readFileSync(join(dir, 'rules.yaml'), 'utf8')) as { how?: { words: string }[] })
      : {}
    for (const h of rules.how ?? []) world.how.keep(h.words, { module: m.id }, person)
    if (rules.how?.length) made.push(`${rules.how.length} How to work line`)
    return { ok: true, what: `Made ${m.name} here, from ${step.made}, with ${made.join(', ')}` }
  }
  if (step.export) {
    const m = world.shape.module(step.export.module)
    if (!m) throw new Error(`No module ${step.export.module} to export.`)
    const look = (
      await here.app().inject({ url: `/api/modules/${m.id}/export`, headers: AS_WINDOW })
    ).json() as ExportView
    if (look.refused) return { ok: false, what: `**Export refused:** ${look.refused}` }
    s.sent = look
    mkdirSync(downloads(s), { recursive: true })
    for (const f of look.files) {
      const res = await here.app().inject({
        method: 'POST',
        url: `/api/modules/${f.module}/export`,
        headers: AS_WINDOW,
        payload: { setup: step.export.setup ?? false },
      })
      if (res.statusCode !== 200)
        return { ok: false, what: `**Export of ${f.name} failed:** ${res.json().problem}` }
      writeFileSync(join(downloads(s), f.file), res.rawPayload)
    }
    return {
      ok: true,
      what: `Pressed Export module on ${m.name}${step.export.setup ? ', Include my setup ticked' : ''}: saved ${look.files.map((f) => f.file).join(', then ')}`,
    }
  }
  if (step.import) {
    s.other ??= await otherAlpha(s)
    const other = s.other
    const bytes = readFileSync(join(downloads(s), step.import))
    // as New module sends a picked file: its bytes, and its name in a header
    const send = (url: string) =>
      other.app().inject({
        method: 'POST',
        url,
        headers: {
          ...AS_WINDOW,
          'content-type': 'application/octet-stream',
          'x-file-name': encodeURIComponent(step.import ?? ''),
        },
        payload: bytes,
      })
    s.look = (await send('/api/kits/pack/look')).json() as PackLookView
    if (s.look.refused) {
      s.said = s.look.refused
      return { ok: true, what: `Brought ${step.import} in on the other Alpha: refused: ${s.said}` }
    }
    const done = await send('/api/kits/pack')
    s.said = done.statusCode === 200 ? done.json().words : `refused: ${done.json().problem}`
    const asked = s.look.signed || s.look.same ? '' : ', its pop-up read, Import pressed'
    return {
      ok: done.statusCode === 200,
      what: `Brought ${step.import} in on the other Alpha's New module${asked}: ${s.said}`,
    }
  }
  if (step.change) {
    const m = world.shape.module(step.change.module)
    if (!m) throw new Error(`No module ${step.change.module} to change.`)
    writeFileSync(join(m.dir, step.change.file), `${step.change.text.trim()}\n`)
    return { ok: true, what: `Changed ${m.name}'s ${step.change.file} here` }
  }
  if (step.there_row) {
    const other = s.other
    const t = other?.world.shape.table(step.there_row.table)
    if (!other || !t) throw new Error(`No table ${step.there_row.table} on the other Alpha.`)
    other.world.records.add(
      t.id,
      [{ values: step.there_row.values, provenance: { kind: 'stated' } }],
      {
        actor: { kind: 'person', id: other.owner.id },
        user: other.owner.id,
        byHand: { words: `Typed a row into ${t.name}` },
      },
    )
    return { ok: true, what: `Typed a row into ${t.name} on the other Alpha` }
  }
  throw new Error('A travel step names nothing to do.')
}

// The second Alpha: a fresh world in the journey's folder, its owner, its engine and its routes.
async function otherAlpha(s: State): Promise<Other> {
  const world = await World.open(join(s.home, 'other', 'tenants', 't_other'))
  const owner = world.owner('Kenil')
  const engine = new Engine(world)
  const app = buildServer({ engine, user: owner, token: 'journey', ports: [4700] })
  return { world, owner, engine, app: () => app }
}

// A travel check, judged here or, under there, on the other Alpha; any other check under there is
// judged there as the runner judges it here.
export async function travelCheck(check: object, here: Alpha): Promise<Saw | null> {
  const s = states.get(here.world)
  if ('there' in check) {
    if (!s?.other) return { check: 'there', ok: false, saw: 'no other Alpha: nothing came in yet' }
    const inner = check.there as object
    const o =
      (await own(inner, s.other, s)) ??
      (await buildCheck(inner, s.other.world)) ??
      (await judge(s.other.world, s.other.owner, Check.parse(inner)))
    return { ...o, check: `on the other Alpha, ${o.check}` }
  }
  return s ? own(check, here, s) : null
}

async function own(check: object, at: Alpha, s: State): Promise<Saw | null> {
  if ('exported' in check) {
    const c = check.exported as { file: string; shows?: string; has?: string[]; not?: string[] }
    const file = join(downloads(s), c.file)
    if (!existsSync(file)) return { check: `${c.file} saved`, ok: false, saw: 'no such file' }
    // the Export pop-up's words, as the window writes them
    const sent = s.sent
    const shown = sent
      ? [
          `Export ${sent.module}: ${sent.about ?? ''}`,
          ...sent.files.slice(0, -1).map((f) => `${f.name} goes too`),
          (sent.setup.rows || sent.setup.lines) &&
            `Include my setup: ${sent.setup.rows} setup rows, ${sent.setup.lines} rules`,
        ]
          .filter(Boolean)
          .join('; ')
      : 'nothing'
    if (c.shows && !new RegExp(c.shows, 'i').test(shown))
      return { check: `the Export pop-up shows /${c.shows}/`, ok: false, saw: shown }
    const opened = join(s.home, 'opened', c.file)
    rmSync(opened, { recursive: true, force: true })
    const { dir } = unpack(file, opened, { developer: false })
    const missing = (c.has ?? []).filter((f) => !existsSync(join(dir, f)))
    const there = (c.not ?? []).filter((f) => existsSync(join(dir, f)))
    return {
      check: `${c.shows ? `the Export pop-up shows /${c.shows}/, ` : ''}${c.file} holds ${(c.has ?? []).join(', ') || 'what it holds'}${c.not?.length ? `, not ${c.not.join(', ')}` : ''}`,
      ok: !missing.length && !there.length,
      saw:
        [
          missing.length && `missing ${missing.join(', ')}`,
          there.length && `holds ${there.join(', ')}`,
        ]
          .filter(Boolean)
          .join('; ') || 'as said',
    }
  }
  if ('brought' in check) {
    const c = check.brought as { pop_up?: boolean; shows?: string; said?: string }
    const look = s.look
    // the pop-up's words, as the window writes them: its title, then what it is
    const shown = look
      ? `${look.there ? `Update ${look.name} to ${look.version}` : `Import ${look.name} to Alpha`}: ${look.about ?? ''}`
      : 'nothing'
    const popped = !!look && !look.refused && !look.signed && !look.same
    const ok =
      (c.pop_up === undefined || popped === c.pop_up) &&
      (!c.shows || new RegExp(c.shows, 'i').test(shown)) &&
      (!c.said || new RegExp(c.said, 'i').test(s.said))
    return {
      check: [
        c.pop_up !== undefined && (c.pop_up ? 'its pop-up showed' : 'no pop-up'),
        c.shows && `the pop-up shows /${c.shows}/`,
        c.said && `Import said /${c.said}/`,
      ]
        .filter(Boolean)
        .join(', '),
      ok,
      saw: `${popped ? 'a pop-up' : 'no pop-up'}: ${shown}; said “${s.said}”`,
    }
  }
  if ('module_from' in check) {
    const c = check.module_from as {
      module: string
      made_here?: boolean
      version?: string
      signed?: boolean | null
    }
    const m = at.world.shape.module(c.module)
    const v = m
      ? ((
          await at.app().inject({ url: `/api/modules/${m.id}`, headers: AS_WINDOW })
        ).json() as ModuleView)
      : null
    const k = v?.kit
    const ok =
      !!v &&
      (c.made_here === undefined || !k === c.made_here) &&
      (c.version === undefined || k?.version === c.version) &&
      (c.signed === undefined || (k?.signed ?? null) === c.signed) &&
      (!k || !!k.imported)
    return {
      check: `${c.module} says it came from ${c.made_here ? 'here' : `a file${c.version ? `, ${c.version}` : ''}${c.signed === false ? ', not signed' : c.signed ? ', signed' : ''}`}`,
      ok,
      saw: !v
        ? 'no such module'
        : !k
          ? 'made here'
          : `imported ${k.imported}, ${k.version}, ${k.signed === null ? 'from a folder' : k.signed ? 'signed' : 'not signed'}`,
    }
  }
  return null
}

// The other Alpha closed with the journey.
export async function closeTravel(world: World): Promise<void> {
  const other = states.get(world)?.other
  if (!other) return
  await other.app().close()
  other.engine.close()
  other.world.close()
}
