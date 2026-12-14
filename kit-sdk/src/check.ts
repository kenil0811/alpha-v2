// `alpha kit check <dir>`: what is wrong with a kit, in plain sentences, before anything
// installs. The core runs it at install and update; a kit author runs it from the command line;
// CI runs it on the standard kits.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'
import { z } from 'zod'
import { agentProblems, readAgents } from './agent.ts'
import { triggersOf } from './automation.ts'
import { type CopyStep, copyProblems } from './copies.ts'
import { CALLS } from './index.ts'
import { API_VERSIONS_SERVED } from './kinds.ts'
import { type KitManifest, Manifest, Setup } from './manifest.ts'
import { componentProblems, pageLookProblems } from './page-look.ts'
import { rulesProblems } from './rules.ts'
import { type ShapeTable, WorkflowFront, workflowProblems } from './workflow.ts'

export interface CheckOptions {
  // the kits a `uses` may name, with their versions, when known (the installed ones, or the
  // bundle's); none given means `uses` is not checked against them
  kits?: { name: string; version: string }[]
  // the models an agent may run on, when known (the core's); none given means not checked
  models?: string[]
}

// "1.2.3" against "1.2": at least that.
export function atLeast(version: string, min: string): boolean {
  const a = version.split('.').map(Number)
  const b = min.split('.').map(Number)
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? 0
    const y = b[i] ?? 0
    if (x !== y) return x > y
  }
  return true
}

// What a kit could say better, in plain sentences: never a refusal. A table or field with no
// about leaves the model guessing what it means (the semantic layer).
export function kitNotes(dir: string): string[] {
  const file = join(dir, 'module.yaml')
  if (!existsSync(file)) return []
  let parsed: ReturnType<typeof Manifest.safeParse>
  try {
    parsed = Manifest.safeParse(parse(readFileSync(file, 'utf8')))
  } catch {
    return []
  }
  if (!parsed.success) return []
  const notes: string[] = []
  if (!parsed.data.business_case)
    notes.push(
      'module.yaml has no business_case: say who the module is for, what it keeps track of, and the decisions it serves.',
    )
  for (const t of parsed.data.tables) {
    if (!t.about) notes.push(`${t.name} has no about: say in a sentence what a row of it is.`)
    const bare = t.fields.filter((f) => !f.about).map((f) => f.name)
    if (bare.length)
      notes.push(
        `${t.name}'s ${bare.join(', ')} ${bare.length === 1 ? 'has' : 'have'} no about: say what each means.`,
      )
  }
  return notes
}

// A summary field names its table's rows and their fields as the kit has them:
// the core checks the rest (the relation points here, a sum takes a number) when it installs.
function summaryProblems(
  m: KitManifest,
  table: string,
  f: KitManifest['tables'][number]['fields'][number],
): string[] {
  const at = `${table}'s ${f.name}`
  if ((f.kind === 'summary') !== !!f.summary)
    return [`${at}: a summary field has a summary, and only a summary field does.`]
  const s = f.summary
  if (!s) return []
  const of = m.tables.find((x) => x.name === s.of)
  if (!of)
    return m.uses.some((u) => u.tables.includes(s.of))
      ? []
      : [`${at} sums up ${s.of}, which is neither the kit's own table nor one named in uses.`]
  const out: string[] = []
  for (const name of [s.through, s.field, s.by, s.where?.field]) {
    const x = name ? of.fields.find((y) => y.name === name) : undefined
    if (name && !x) out.push(`${at} names ${name}, which ${s.of} does not have.`)
    if (x?.kind === 'summary')
      out.push(`${at} reads ${name}, a summary: a summary takes a stored value.`)
  }
  if (!s.through && !of.fields.some((y) => y.kind === 'relation' && y.relates_to === table))
    out.push(`${at}: no field of ${s.of} relates to ${table}, so it has nothing to sum up.`)
  if (s.op !== 'count' && !s.field) out.push(`${at}: ${s.op} needs the field it takes.`)
  return out
}

export function checkKit(dir: string, options: CheckOptions = {}): string[] {
  const problems: string[] = []
  const file = join(dir, 'module.yaml')
  if (!existsSync(file)) return [`There is no kit at ${dir}: it has no module.yaml.`]
  let raw: unknown
  try {
    raw = parse(readFileSync(file, 'utf8'))
  } catch (err) {
    return [`module.yaml is not YAML: ${err instanceof Error ? err.message : String(err)}`]
  }
  const parsed = Manifest.safeParse(raw)
  if (!parsed.success) return [`module.yaml is not right: ${z.prettifyError(parsed.error)}`]
  const m: KitManifest = parsed.data
  if (m.api === undefined)
    problems.push(
      `module.yaml says no api: the kit API it was written for (api: ${API_VERSIONS_SERVED.at(-1)}).`,
    )
  else if (!(API_VERSIONS_SERVED as readonly number[]).includes(m.api))
    problems.push(
      `module.yaml says api: ${m.api}; this Alpha serves ${API_VERSIONS_SERVED.join(', ')}.`,
    )
  // a module's standing work is its workflows (kit API 7): one still in automations/ is said, never
  // read in its old shape
  if (existsSync(join(dir, 'automations')) || existsSync(join(dir, 'schedules')))
    problems.push(
      "The kit keeps its standing work in automations/: since kit API 7 a module's are workflows, in workflows/, each listing its steps.",
    )
  // the agents it carries, from api 3
  if (existsSync(join(dir, 'agents'))) {
    if ((m.api ?? 0) < 3) problems.push('The kit carries agents/, which needs api: 3.')
    problems.push(...agentProblems(join(dir, 'agents'), options.models))
  }
  // its own lines, from api 4
  problems.push(...rulesProblems(dir, m.api ?? 0, m.tables))
  for (const u of m.uses)
    if (u.module)
      problems.push(
        `module.yaml uses the module ${u.module}: a kit names the kits it reads (kit: <name>), never a module made on one Alpha.`,
      )
  const own = new Set(m.tables.map((t) => t.name))
  const usedTables = new Set(m.uses.flatMap((u) => u.tables))
  // the keys of the agents it carries: an automation of the module may name one to wake
  const agentKeys = new Set(
    existsSync(join(dir, 'agents'))
      ? readAgents(join(dir, 'agents')).flatMap((a) => (typeof a === 'string' ? [] : [a.key]))
      : [],
  )
  const keys = new Set<string>()
  for (const t of m.tables) {
    // a tab kept is a part's or a setup table's: a main table is a tab already
    if (t.tab && !t.setup && !t.fields.some((f) => f.part_of))
      problems.push(
        `${t.name} is one of the module's tabs already: tab is for a part or a setup table.`,
      )
    for (const f of t.fields) {
      const key = `${t.name}:${f.key ?? f.name}`
      if (keys.has(key)) problems.push(`${t.name} has two fields keyed ${f.key ?? f.name}.`)
      keys.add(key)
      if (f.kind === 'relation') {
        if (!f.relates_to) problems.push(`${t.name}'s ${f.name} is a relation with no relates_to.`)
        else if (!own.has(f.relates_to) && !usedTables.has(f.relates_to))
          problems.push(
            `${t.name}'s ${f.name} relates to ${f.relates_to}, which is neither the kit's own table nor one named in uses.`,
          )
      }
      if (f.many && f.kind !== 'relation' && f.kind !== 'choice')
        problems.push(`${t.name}'s ${f.name}: only a relation or a choice holds several (many).`)
      problems.push(...summaryProblems(m, t.name, f))
      if (f.per && f.kind !== 'person')
        problems.push(`${t.name}'s ${f.name}: only a person field holds one row per person (per).`)
      // a default (★) is one of the choice's own, on a choice holding one
      if (
        f.default !== undefined &&
        (f.kind !== 'choice' || f.many || !f.choices?.includes(f.default))
      )
        problems.push(
          `${t.name}'s ${f.name}: a default is one of the choices of a choice holding one (${f.default}).`,
        )
      // a part belongs to one row of a table, never to a list or to itself
      if (f.part_of && (f.kind !== 'relation' || f.many || f.relates_to === t.name))
        problems.push(
          `${t.name}'s ${f.name} can be part_of only as a relation to one row of another table.`,
        )
    }
    if (t.fields.filter((f) => f.per).length > 1)
      problems.push(`${t.name} says per on more than one field; a table is one row per one person.`)
    if (t.fields.filter((f) => f.part_of).length > 1)
      problems.push(`${t.name} is part of more than one table; a row is part of one row.`)
    if (t.setup && t.fields.some((f) => f.part_of))
      problems.push(`${t.name} is both setup and part of a row; it is one or the other.`)
    problems.push(...textProblems(m, t))
  }
  if (options.kits)
    for (const u of m.uses) {
      if (!u.kit) continue
      const k = options.kits.find((x) => x.name === u.kit)
      if (!k) problems.push(`The kit uses ${u.kit}, which is not there.`)
      else if (u.min && !atLeast(k.version, u.min))
        problems.push(`The kit uses ${u.kit} ${u.min} or newer; ${k.version} is there.`)
    }
  const setupFile = join(dir, 'setup.yaml')
  // the rows that start switched off, by table: each must be of a table a workflow reads row by row
  const startsOff: { table: string; key: string }[] = []
  if (existsSync(setupFile)) {
    const s = Setup.safeParse(parse(readFileSync(setupFile, 'utf8')) ?? {})
    if (!s.success) problems.push(`setup.yaml is not right: ${z.prettifyError(s.error)}`)
    else
      for (const [table, rows] of Object.entries(s.data)) {
        for (const r of rows) if (r.off) startsOff.push({ table, key: r.key })
        if (!own.has(table))
          problems.push(`setup.yaml has rows for ${table}, which the kit has no table called.`)
        const t = m.tables.find((x) => x.name === table)
        for (const r of rows) {
          if (r.line && !t?.text)
            problems.push(`setup.yaml gives ${table} a line, but ${table} is not written as text.`)
          if (r.line && t?.text && !(r.under && r.under in t.text.headings))
            problems.push(
              `setup.yaml's line ${r.key} in ${table} is under ${r.under ?? 'no heading'}; its headings are ${Object.keys(t.text.headings).join(', ')}.`,
            )
        }
      }
  }
  // a page that belongs to a table's records names one of the kit's own tables
  const pagesDir = join(dir, 'pages')
  const owned = new Set([...own].map((t) => t.toLowerCase()))
  if (existsSync(pagesDir))
    for (const f of readdirSync(pagesDir).filter((x) => x.endsWith('.html'))) {
      const html = readFileSync(join(pagesDir, f), 'utf8')
      // a page draws with Alpha's look alone (rules C3)
      problems.push(...pageLookProblems(`pages/${f}`, html))
      const record = /<meta\s+name=["']alpha-record["']\s+content=["']([^"']+)["']/i.exec(html)?.[1]
      if (record && !owned.has(record.toLowerCase()))
        problems.push(
          `pages/${f} belongs to the records of ${record}, which the kit has no table called.`,
        )
    }
  // a custom component is held by the same walls (tabs on every row, step 5)
  const componentsDir = join(dir, 'components')
  if (existsSync(componentsDir))
    for (const f of readdirSync(componentsDir))
      problems.push(
        ...(f.endsWith('.js')
          ? componentProblems(`components/${f}`, readFileSync(join(componentsDir, f), 'utf8'))
          : [`components/${f}: a component is a .js file.`]),
      )
  problems.push(...tabProblems(dir, m))
  problems.push(...rowProblems(m))
  const gated = new Set(CALLS.filter((c) => c.effect).map((c) => c.name))
  // a skill is a how-to the model follows, never code: that is a script (the definitions, 27 Nov)
  for (const f of codeIn(join(dir, 'skills'), 'skills'))
    problems.push(`${f} is code in a skill: a module's code is kept under scripts/<name>/.`)
  if (existsSync(join(dir, 'agents')))
    for (const a of readdirSync(join(dir, 'agents')))
      for (const f of codeIn(join(dir, 'agents', a, 'skills'), `agents/${a}/skills`))
        problems.push(`${f} is code in a skill: an agent's skills are how-tos only.`)
  for (const f of codeIn(join(dir, 'scripts'), 'scripts')) {
    const zone = ZONE.exec(readFileSync(join(dir, f), 'utf8'))?.[1]
    if (zone)
      problems.push(
        `${f} takes a time zone of its own (${zone}): today is alpha.today(), the person's own day, wherever the rows are about.`,
      )
  }
  const shapes: ShapeTable[] = m.tables.map((t) => ({
    name: t.name,
    setup: !!t.setup,
    headings: t.text ? Object.keys(t.text.headings) : null,
    documents: t.documents ?? [],
    partOf: t.fields.find((f) => f.part_of)?.relates_to ?? null,
    fields: t.fields.map((f) => ({ name: f.name, kind: f.kind, choices: f.choices ?? [] })),
  }))
  const workflowsDir = join(dir, 'workflows')
  const workflowFiles = existsSync(workflowsDir)
    ? readdirSync(workflowsDir).filter((f) => f.endsWith('.md'))
    : []
  const workflowNames = new Map<string, string[]>()
  const readByRow = new Set<string>()
  const copySteps: CopyStep[] = []
  for (const f of workflowFiles) {
    const text = readFileSync(join(workflowsDir, f), 'utf8')
    const fm = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text)
    if (!fm) {
      problems.push(`workflows/${f} has no front matter.`)
      continue
    }
    const front = WorkflowFront.safeParse(parse(fm[1] as string))
    if (!front.success) {
      problems.push(`workflows/${f} is not right: ${z.prettifyError(front.error)}`)
      continue
    }
    const w = front.data
    const name = w.name ?? f.replace(/\.md$/, '')
    workflowNames.set(
      name,
      w.steps.map((s) => s.name),
    )
    for (const step of w.steps) {
      const at = `${name}'s step ${step.name}`
      if (step.reads) readByRow.add(step.reads.toLowerCase())
      if (step.runs && !/^(\.\/)?scripts\/./.test(step.runs.script))
        problems.push(
          `${at} runs ${step.runs.script}; a module's code is kept under scripts/<name>/.`,
        )
      else if (step.runs && !existsSync(join(dir, step.runs.script)))
        problems.push(`${at} runs ${step.runs.script}, which is not in the kit.`)
      // a tab it makes is one of the kit's own, with a maker (tabs on every row, api 6)
      const made = step.makes ? (m.tabs ?? []).find((t) => t.key === step.makes?.tab) : undefined
      if (step.makes && !made)
        problems.push(`${at} makes the tab ${step.makes.tab}, which the kit does not have.`)
      else if (made && !made.maker)
        problems.push(`${at} makes the tab ${made.key}, which has no maker to make it.`)
      if (typeof step.wakes === 'string' && !agentKeys.has(step.wakes))
        problems.push(
          `${at} wakes ${step.wakes}, which is not one of the kit's agents${agentKeys.size ? ` (${[...agentKeys].join(', ')})` : ''}.`,
        )
    }
    problems.push(...workflowProblems(name, w, shapes, usedTables))
    for (const step of w.steps) {
      const script = step.runs?.script ?? null
      copySteps.push({
        workflow: name,
        file: `workflows/${f}`,
        step: step.name,
        trigger: w.trigger,
        script,
        input: step.runs?.input ?? null,
        code:
          script && existsSync(join(dir, script)) ? readFileSync(join(dir, script), 'utf8') : null,
      })
    }
    for (const t of w.touches ?? [])
      if (!own.has(t) && !usedTables.has(t))
        problems.push(
          `${name} touches ${t}, which is neither the kit's own table nor one named in uses.`,
        )
    for (const e of w.effects ?? [])
      if (!gated.has(e))
        problems.push(
          `${name} names the effect ${e}; the calls with an effect are ${[...gated].join(', ')}.`,
        )
    for (const t of w.needs.tables)
      if (!own.has(t) && !usedTables.has(t))
        problems.push(
          `${name} needs ${t}, which is neither the kit's own table nor one named in uses.`,
        )
    for (const t of triggersOf(w.trigger))
      if ('changes' in t)
        for (const table of Array.isArray(t.changes) ? t.changes : [t.changes])
          if (!own.has(table) && !usedTables.has(table))
            problems.push(
              `${name} runs when ${table} changes, which is neither the kit's own table nor one named in uses.`,
            )
    if (!(fm[2] as string).trim()) problems.push(`${name} has no brief under its front matter.`)
  }
  problems.push(...storyProblems(m, workflowNames, usedTables))
  // a list written out as steps, a copy each (rule W15)
  problems.push(...copyProblems(copySteps))
  // a row starts switched off only where a workflow reads its table row by row (rule W14)
  for (const r of startsOff)
    if (!readByRow.has(r.table.toLowerCase()))
      problems.push(
        `setup.yaml's row ${r.key} in ${r.table} starts off, but no workflow reads ${r.table} row by row, so there is nothing to switch.`,
      )
  return problems
}

// A place's time zone written into code (Asia/Kolkata): a script's day is the person's, which Alpha
// knows. UTC, to word a date that has no hour, is none.
const ZONE = /timeZone:\s*['"`]([A-Z][A-Za-z]+\/[A-Za-z_/]+)['"`]/

// The code files under a folder, by their path from the kit.
function codeIn(root: string, at: string): string[] {
  if (!existsSync(root)) return []
  return readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.(m?js|cjs|ts)$/i.test(f))
    .map((f) => `${at}/${f}`)
}

// The rows picked out by choice field name fields and choices that are there.
function whereProblems(
  at: string,
  where: Record<string, string[]>,
  t: KitManifest['tables'][number],
): string[] {
  return Object.entries(where).flatMap(([name, any]) => {
    const f = t.fields.find((x) => (x.key ?? x.name) === name || x.name === name)
    if (f?.kind !== 'choice')
      return [`${at} picks rows by ${name}, which is no choice of ${t.name}.`]
    const off = any.filter((c) => !(f.choices ?? []).includes(c))
    return off.length ? [`${at}: ${t.name}'s ${name} has no choice ${off.join(' or ')}.`] : []
  })
}

// A workflow's step, as a story names it: Find jobs: Filter.
const stepNamed = (does: string, workflows: Map<string, string[]>): boolean =>
  [...workflows].some(([w, steps]) => steps.some((s) => does === `${w}: ${s}`))

// The story names the module's own workflows and tables.
function storyProblems(
  m: KitManifest,
  workflows: Map<string, string[]>,
  used: Set<string>,
): string[] {
  return (m.story?.steps ?? []).flatMap((s) => {
    const at = `The story's ${s.name}`
    const now = s.now ? m.tables.find((t) => t.name === s.now?.table) : undefined
    return [
      ...s.does
        .filter((d) => !workflows.has(d) && !stepNamed(d, workflows))
        .map((d) => `${at} is done by ${d}, which is none of the kit's workflows or their steps.`),
      ...s.change
        .filter((t) => !m.tables.some((x) => x.name === t) && !used.has(t))
        .map((t) => `${at} is changed by ${t}, which the kit has no table called.`),
      ...(s.now && !now
        ? [`${at} counts rows of ${s.now.table}, which the kit has no table called.`]
        : []),
      ...(s.now && now ? whereProblems(at, s.now.where, now) : []),
      ...(s.now && !s.now.says.includes('{n}') ? [`${at} says its number with no {n} in it.`] : []),
    ]
  })
}

// A table written as text names what is there: its fields, the choices its headings set, the
// table its checks measure and the tests code knows, or the fields its terms are set in.
export const TESTS = [
  'At most',
  'At least',
  'Is one of',
  'Is not one of',
  'Mentions',
  'Does not mention',
] as const
function textProblems(m: KitManifest, t: KitManifest['tables'][number]): string[] {
  const out: string[] = []
  const field = (name: string | undefined, of = t) =>
    name ? of.fields.find((f) => f.name === name) : undefined
  if (t.text && !t.setup)
    out.push(`${t.name} is written as text, so it is a setup table (setup: true).`)
  const x = t.text
  if (x?.sets) {
    for (const f of [x.sets.term, x.sets.value, x.words])
      if (f && !field(f)) out.push(`${t.name} has no field ${f} for its terms.`)
    const value = field(x.sets.value)
    if (value && !['number', 'money', 'percent', 'text', 'date'].includes(value.kind))
      out.push(`${t.name}'s ${x.sets.value} is a ${value.kind}, which no term's value is.`)
  }
  if (x?.heading) {
    const heading = field(x.heading)
    if (heading?.kind !== 'choice')
      out.push(`${t.name}'s text heading ${x.heading} is not a choice field.`)
    for (const v of Object.values(x.headings))
      if (heading && !(heading.choices ?? []).includes(v))
        out.push(`${t.name}'s heading sets ${x.heading} to ${v}, which is not one of its choices.`)
  }
  if (x?.measures) {
    const measured = m.tables.find((y) => y.name === x.measures)
    if (!measured)
      out.push(`${t.name}'s checks measure ${x.measures}, which the kit has no table called.`)
    for (const f of [x.field, x.value, x.words, x.found])
      if (f && !field(f)) out.push(`${t.name} has no field ${f} for its text.`)
    const test = field(x.test)
    if (test?.kind !== 'choice') out.push(`${t.name}'s test field ${x.test} is not a choice field.`)
    else {
      if (!(test.choices ?? []).some((c) => (TESTS as readonly string[]).includes(c)))
        out.push(`${t.name}'s ${x.test} names none of the tests code knows: ${TESTS.join(', ')}.`)
      if (x.judge && !(test.choices ?? []).includes(x.judge))
        out.push(`${t.name}'s judge ${x.judge} is not one of ${x.test}'s choices.`)
    }
    if (x.leads && measured && !field(x.leads, measured))
      out.push(`${x.measures} has no field ${x.leads} for an effect to lead with.`)
    if (x.ranks && measured) {
      for (const h of [x.ranks.drops, x.ranks.prefers])
        if (!(h in x.headings))
          out.push(`${t.name} ranks by the heading ${h}, which it does not have.`)
      const match = field(x.ranks.match, measured)
      if (match?.kind !== 'choice' || match.choices?.length !== 3)
        out.push(`${x.measures}'s ${x.ranks.match} is not a choice of three, the best fit first.`)
      if (field(x.ranks.order, measured)?.kind !== 'number')
        out.push(`${x.measures}'s ${x.ranks.order} is not a number field to sort by fit.`)
      out.push(...whereProblems(`${t.name}'s ranks`, x.ranks.open, measured))
    }
  }
  return out
}

// What a table says of its rows that names fields: the head of their page, and their moves.
function rowProblems(m: KitManifest): string[] {
  return m.tables.flatMap((t) => {
    const field = (n: string) => t.fields.find((f) => f.name === n || f.key === n)
    const out = (t.head ?? [])
      .filter((n) => !field(n))
      .map((n) => `${t.name}'s head names ${n}, which it has no field called.`)
    for (const f of t.fields)
      if (f.auto && f.kind !== 'choice')
        out.push(
          `${t.name}'s ${f.name} is set by its workflows alone (auto), which only a choice can be.`,
        )
    for (const v of t.moves ?? []) {
      const ranks = v.why && m.tables.find((x) => x.name === v.why?.lines)?.text
      if (v.why && !(ranks?.ranks && ranks.measures === t.name))
        out.push(
          `${t.name}'s ${v.name} asks why for ${v.why.lines}, whose lines do not rank ${t.name}.`,
        )
      for (const [n, any] of [
        ...Object.entries(v.sets).map(([k, x]) => [k, [x]] as const),
        ...Object.entries(v.when ?? {}),
      ])
        if (!any.every((x) => field(n)?.choices?.includes(x)))
          out.push(`${t.name}'s ${v.name} names ${n} ${any.join(' or ')}, which it does not offer.`)
    }
    return out
  })
}

// Tabs on a table's rows (kit API 6): each key once, on a table the kit has or names in uses, drawn
// by a page it has, made by a script it has, shown by a field that is there; one on another kit's
// table names the kit's own relation to it that decides which rows show it (calls 35-37).
function tabProblems(dir: string, m: KitManifest): string[] {
  if (!m.tabs.length) return []
  const problems: string[] = []
  if ((m.api ?? 0) < 6) problems.push('module.yaml lists tabs, which needs api: 6.')
  const seen = new Set<string>()
  const tableOf = (name: string) => m.tables.find((t) => t.name === name)
  const has = (t: { fields: { name: string; key?: string | undefined }[] }, f: string) =>
    t.fields.some((x) => x.name === f || x.key === f)
  for (const tab of m.tabs) {
    const at = `The tab ${tab.key}`
    if (seen.has(tab.key)) problems.push(`Two tabs are keyed ${tab.key}.`)
    seen.add(tab.key)
    if (tab.draws) {
      const d = tab.draws
      const t = tableOf(tab.table ?? '')
      const part = d.part ? tableOf(d.part) : undefined
      if (d.document && !t?.documents?.includes(d.document))
        problems.push(`${at} draws ${d.document}, a kind of document ${tab.table} does not take.`)
      for (const f of d.beside)
        if (t && !has(t, f))
          problems.push(`${at} says ${f} beside it, which ${t.name} has no field called.`)
      if (d.part && !part?.fields.some((f) => f.part_of && f.relates_to === tab.table))
        problems.push(`${at} draws ${d.part}, whose rows are not part of ${tab.table}'s.`)
      for (const f of Object.values(d.says ?? {}))
        if (f && part && !has(part, f))
          problems.push(`${at} reads ${part.name}'s ${f}, which it has no field called.`)
      for (const [f, any] of Object.entries(d.over)) {
        const field = t?.fields.find((x) => x.name === f || x.key === f)
        if (t && !any.every((v) => field?.choices?.includes(v)))
          problems.push(
            `${at} is over at ${f} ${any.join(' or ')}, which ${t.name} does not offer.`,
          )
      }
    } else if (!existsSync(join(dir, 'pages', `${tab.page}.html`)))
      problems.push(`${at} is drawn by pages/${tab.page}.html, which the kit does not have.`)
    // a maker is a script, or a folder whose run.js it is
    const maker = tab.maker ? join(dir, 'scripts', tab.maker) : ''
    if (
      tab.maker &&
      !(existsSync(maker) && (!statSync(maker).isDirectory() || existsSync(join(maker, 'run.js'))))
    )
      problems.push(`${at} is made by scripts/${tab.maker}, which the kit does not have.`)
    if (tab.choosers.length && !tab.maker)
      problems.push(
        `${at} has choosers but no maker: a choice is something its maker makes it for.`,
      )
    // what it relies on is the kit's own, or a kit's or connector's it names in uses
    const rel = tab.relies_on
    for (const f of rel?.fields ?? []) {
      const [table = '', field = ''] = f.split('.')
      const t = tableOf(table)
      const used = m.uses.some((u) => u.tables.includes(table))
      if (!used && (!t || !has(t, field)))
        problems.push(`${at} relies on ${f}, which the kit does not have.`)
    }
    for (const c of rel?.connections ?? [])
      if (!m.uses.some((u) => u.connector === c))
        problems.push(`${at} relies on the connection ${c}; the kit names no ${c} in uses.`)
    for (const c of rel?.components ?? [])
      if (!existsSync(join(dir, 'components', `${c}.js`)))
        problems.push(`${at} relies on the component ${c}, which the kit does not ship.`)
    for (const c of tab.choosers) {
      const [table = '', field = ''] = (c.field ?? '').split('.')
      const t = tableOf(table)
      if (c.kind === 'field' && (!t || !has(t, field)))
        problems.push(
          `${at}'s ${c.label} chooses from ${c.field ?? 'no field'}, which the kit does not have.`,
        )
      if (c.kind === 'list' && !c.options?.length)
        problems.push(`${at}'s ${c.label} is a list with no options.`)
    }
    if (tab.table) {
      const t = tableOf(tab.table)
      if (!t) problems.push(`${at} sits on ${tab.table}, which the kit has no table called.`)
      else if (tab.when && !has(t, tab.when.field))
        problems.push(
          `${at} shows by ${tab.table}'s ${tab.when.field}, which is not one of its fields.`,
        )
    }
    if (tab.on) {
      const used = m.uses.find((u) => u.kit === tab.on?.kit)
      if (!used)
        problems.push(
          `${at} sits on ${tab.on.kit}'s ${tab.on.table}; the kit names no ${tab.on.kit} in uses.`,
        )
      const by = tab.linked_by && tableOf(tab.linked_by.table)
      const f = by?.fields.find(
        (x) => x.name === tab.linked_by?.field || x.key === tab.linked_by?.field,
      )
      if (!f || f.kind !== 'relation' || f.relates_to !== tab.on.table)
        problems.push(
          `${at} shows on the ${tab.on.table} rows ${tab.linked_by?.table ?? 'a table'}'s ${tab.linked_by?.field ?? 'field'} links to: that must be one of the kit's relations to ${tab.on.table}.`,
        )
    }
  }
  return problems
}
