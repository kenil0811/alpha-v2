// Keeping a file in a module (`keep`): a script, a skill, an automation, a page or the module's notes.
// Each keep is a commit in the module's folder, so its versions can be read back; an automation kept
// from the desk starts on, since the person asked for it.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, normalize } from 'node:path'
import {
  type CopyStep,
  copyProblems,
  KitTestCase,
  pageLookProblems,
  type ShapeTable,
  workflowProblems,
} from '@alpha/kit-sdk'
import { parse } from 'yaml'
import { z } from 'zod'
import { keepComponent } from '../pages/components.ts'
import { Refused } from '../world/kinds.ts'
import { maintainerOf, refuseManaged } from '../world/maintained.ts'
import { asks } from '../world/shape/asks.ts'
import type { Module, WriteCtx } from '../world/shape/index.ts'
import type { World } from '../world/world.ts'
import { type AutomationFile, parseAutomation, syncAutomations, whenWords } from './automations.ts'
import { holdForBuild, refuseUndrawn } from './builds.ts'
import { refuseDoesBehind } from './does.ts'
import { commitAll } from './git.ts'
import { installedKits, recordChange } from './kits/index.ts'
import { usesOf } from './runs/walls.ts'
import { inScripts, isCode } from './scripts.ts'
import { settleTried } from './tried.ts'

export const PLACES = [
  'scripts/',
  'skills/',
  'workflows/',
  'pages/',
  'components/',
  'files/',
  'tests/',
]

// A path inside the module, in one of its places; module.yaml and setup rows change by other ways.
export function placeOf(path: string): string {
  const rel = normalize(path.trim()).replace(/^\.\//, '')
  if (rel.startsWith('/') || rel.split('/').includes('..') || rel.includes('/.git'))
    throw new Refused(`${path} is not a place in a module.`)
  // a module's standing work is a workflow (kit API 7): the old place is said, never kept
  if (rel.startsWith('automations/'))
    throw new Refused(
      `A module's standing work is a workflow now: keep it as workflows/${rel.slice('automations/'.length)}, listing its steps (guide: workflows).`,
    )
  if (rel !== 'NOTES.md' && !PLACES.some((p) => rel.startsWith(p) && rel.length > p.length))
    throw new Refused(
      `A module keeps NOTES.md and files under ${PLACES.join(', ')}; ${path} is none of these.`,
    )
  return rel
}

function check(world: World, module: Module, rel: string, text: string): string | null {
  // a skill is a how-to the model follows; what runs is a script (the definitions, 27 Nov)
  if (rel.startsWith('skills/') && isCode(rel))
    throw new Refused(`A skill is a how-to, never code: keep ${rel} under scripts/ instead.`)
  if (/^workflows\/[^/]+\.md$/.test(rel)) {
    // its shape (rule W1) is the kit format's; what its start and steps name is there (W2)
    const a = parseAutomation(text, rel)
    for (const s of a.steps) {
      if (s.runs && !inScripts(s.runs.script))
        throw new Refused(
          `${a.name}'s step ${s.name} runs ${s.runs.script}; a module's code is kept under scripts/.`,
        )
      if (s.runs && !existsSync(join(module.dir, s.runs.script)))
        throw new Refused(
          `${a.name}'s step ${s.name} runs ${s.runs.script}, which is not kept yet: keep it first.`,
        )
    }
    const problems = [
      ...workflowProblems(a.name, a, shapeTables(world, module), usedTables(module)),
      // a list written out as steps, a copy each (W15), beside the module's other workflows
      ...copyProblems([...copySteps(module, rel, a), ...otherSteps(module, rel)], rel),
    ]
    if (problems.length) throw new Refused(problems.join(' '))
    return `${a.name} is on, ${whenWords(a.trigger)}`
  }
  // a page draws with Alpha's look alone, whoever keeps it (rules C3)
  if (/^pages\/.+\.html$/.test(rel)) {
    const problems = pageLookProblems(rel, text)
    if (problems.length) throw new Refused(problems.join(' '))
  }

  // a test is a case of the kit format, on made-up rows (kit-sdk tests.ts), run by the module tool
  if (rel.startsWith('tests/')) {
    if (!/^tests\/[^/]+\.yaml$/.test(rel))
      throw new Refused(`A test is one file, tests/<name>.yaml; ${rel} is not one.`)
    let raw: unknown
    try {
      raw = parse(text)
    } catch (err) {
      throw new Refused(`${rel} is not YAML: ${err instanceof Error ? err.message : String(err)}`)
    }
    const c = KitTestCase.safeParse(raw ?? {})
    if (!c.success)
      throw new Refused(
        `${rel} is not a test as the kit format says one: ${z.prettifyError(c.error)}`,
      )
    if (!c.data.automation && !c.data.script)
      throw new Refused(`${rel} names no automation or script to run.`)
  }
  if (/^skills\/[^/]+\/SKILL\.md$/.test(rel)) {
    const m = /^---\n([\s\S]*?)\n---/.exec(text)
    const front = (m ? parse(m[1] as string) : null) as { name?: unknown; description?: unknown }
    if (!front?.name || !front.description)
      throw new Refused(`${rel} needs front matter with a name and a description.`)
  }
  return null
}

// A workflow's steps as the wall on copies sees them, each with the code it runs.
const copySteps = (module: Module, rel: string, a: AutomationFile): CopyStep[] =>
  a.steps.map((s) => {
    const file = s.runs ? join(module.dir, s.runs.script) : ''
    return {
      workflow: a.name,
      file: rel,
      step: s.name,
      trigger: a.trigger,
      script: s.runs?.script ?? null,
      input: s.runs?.input ?? null,
      code: file && existsSync(file) ? readFileSync(file, 'utf8') : null,
    }
  })

// The steps of the module's other workflows; one that cannot be read is said where it is kept.
function otherSteps(module: Module, rel: string): CopyStep[] {
  const dir = join(module.dir, 'workflows')
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .map((f) => `workflows/${f}`)
    .filter((f) => f.endsWith('.md') && f !== rel)
    .flatMap((f) => {
      try {
        return copySteps(module, f, parseAutomation(readFileSync(join(module.dir, f), 'utf8'), f))
      } catch {
        return []
      }
    })
}

// The module's tables as the walls on a workflow see them, those of the modules inside it too.
function shapeTables(world: World, module: Module): ShapeTable[] {
  return world.shape
    .within(module.id)
    .flatMap((id) => world.shape.tables(id))
    .map((t) => ({
      name: t.name,
      setup: t.setup,
      headings: t.written?.text ? Object.keys(t.written.text.headings) : null,
      fields: t.fields.map((f) => ({ name: f.name, kind: f.kind, choices: f.choices })),
    }))
}

// The tables of other modules it names in uses.
const usedTables = (module: Module): Set<string> =>
  new Set(usesOf(module.dir).flatMap((u) => u.tables))

// A file a script reads, not one that runs or that Alpha is told: a source's reader, a list, a
// mapping. Kept beside its script under scripts/, or under files/.
const isData = (rel: string) =>
  /^(scripts|files)\//.test(rel) && /\.(json|ya?ml|csv|tsv|txt)$/i.test(rel)

// Whether the module's kit shipped this file; when its folder is not on this Mac, taken as shipped.
function shipped(world: World, module: Module, rel: string): boolean {
  const kit = installedKits(world).find((k) => k.module === module.id)
  if (!kit) return false
  return !existsSync(kit.source) || existsSync(join(kit.source, rel))
}

// The file's words, given or already written in the folder; checked, committed, and the module's
// automations read again.
export async function keep(
  world: World,
  module: Module,
  path: string,
  content: string | undefined,
  ctx: WriteCtx,
): Promise<string> {
  const rel = placeOf(path)
  // a custom component is the whole Alpha's, never one module's: kept in the shared set, held by
  // the page walls (tabs on every row, step 5)
  if (rel.startsWith('components/')) {
    const name = /^components\/([^/]+)\.js$/.exec(rel)?.[1]
    if (!name)
      throw new Refused(`A component is one file, components/<name>.js; ${rel} is not one.`)
    if (content === undefined) throw new Refused(`Give ${rel}'s code to keep it.`)
    keepComponent(world, name, content)
    world.line({
      actor: ctx.actor,
      kind: 'wrote',
      words: `Kept the component ${name}, for every module's pages.`,
      data: { component: name },
      user: ctx.user ?? null,
      turn: ctx.turn ?? null,
    })
    return `Kept the component ${name}; any module's page draws it as { ${name}: … }.`
  }
  const full = join(module.dir, rel)
  const text = content ?? (existsSync(full) ? readFileSync(full, 'utf8') : null)
  if (text === null) throw new Refused(`${rel} is not in ${module.name} yet: give its words.`)
  // a workflow the build's brief said there would not be (rules D16)
  refuseUndrawn(world, ctx.turn, module.id, rel)
  const automation = check(world, module, rel, text)
  // what a step does is said again whenever its script changed (rules W9)
  await refuseDoesBehind(module, rel, text)
  // nothing is kept in a managed module (rules M2); a file a kit someone else maintains shipped
  // asks the person first (M4), and one the firm adds to its module, as a source's own reader,
  // is theirs. A fix the person asked for needs no second yes: a data file the kit shipped,
  // changed in the turn they asked in, is kept at once and counted as a change of theirs the
  // maintainer has not seen. What runs (a script, an automation), what Alpha is told (a skill's
  // words, the notes) and a page still ask
  refuseManaged(world, module.id, `keep ${rel}`, ctx)
  if (shipped(world, module, rel)) {
    if (!ctx.said || !isData(rel))
      asks(
        world.shape,
        { module: module.id },
        () => ({ words: `keep ${rel}`, method: 'keep', args: [module.id, rel, text] }),
        ctx,
      )
    else if (maintainerOf(world, module.id))
      recordChange(world, module.id, `Keep ${rel}`, undefined, ctx.user ?? ctx.said.user)
  }
  if (content !== undefined) {
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, content)
  }
  const commit = await commitAll(module.dir, `Kept ${rel}`)
  syncAutomations(world, module, 'on')
  // nothing untried runs on the firm's rows: an automation an agent keeps waits for a passing try
  const held = settleTried(world, module, rel, ctx)
  // and one kept in a build waits for the person's Turn it on (builds.ts)
  const build = /^workflows\//.test(rel) ? holdForBuild(world, ctx.turn, module.id, rel) : null
  if (build) held.splice(0, held.length, build)
  const words = `${
    commit
      ? `Kept ${rel} in ${module.name}${automation && !held.length ? `; ${automation}` : ''}.`
      : `${rel} in ${module.name} was already kept as it is.`
  }${held.length ? ` ${held.join(' ')}` : ''}`
  world.line({
    actor: ctx.actor,
    kind: 'kept',
    words,
    data: { module: module.id, path: rel, commit },
    module: module.id,
    user: ctx.user ?? null,
    turn: ctx.turn ?? null,
  })
  return words
}
