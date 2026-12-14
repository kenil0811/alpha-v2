// A build's Ready card (the core plan, B4 and B5; week 2, step 3): put once the draft can go in.
// The builder says what was built, what could not be, and for each check of the brief the test that
// proves it or why no test can; code writes the rest from the draft and the tests that ran: each
// check's result, what is in the module and what arrives with it, what a change changes, what
// Turn it on switches on. A failing test is said first and does not block (Kenil, 9 Dec: loose for
// now); a draft the check faults, or a workflow no try ran from start to end, gets no Ready.
import { pagesOf } from '../pages/pages.ts'
import { one } from '../world/db.ts'
import type { Actor } from '../world/journal.ts'
import { Refused } from '../world/kinds.ts'
import { BUILD_TITLE } from '../world/tasks/types.ts'
import type { World } from '../world/world.ts'
import { bullets } from './brief.ts'
import {
  builtFrom,
  draftDir,
  draftManifest,
  draftProblems,
  hasDraft,
  mendOf,
} from './build-draft.ts'
import {
  agreedBrief,
  buildOf,
  cardsOf,
  draftWorkflows,
  keptBrief,
  READY,
  type Ready,
  skipped,
  TURN_IT_ON,
} from './builds.ts'
import { checkWords } from './checks.ts'
import { changeBase, changeSummary } from './draft-change.ts'
import type { DraftCheck } from './draft-check.ts'
import { sourcesOf } from './first-look.ts'
import { readKit } from './kits/read.ts'

// What the builder gives for Ready: the rest is worked out.
export interface ReadyGiven {
  not_done?: string | undefined
  built: string[]
  // each check of the brief: the test that proves it, by its name, or why no test can
  checks: { check: string; test?: string | undefined; cannot?: string | undefined }[]
  needs?: string | undefined
  // each source it reads outside Alpha: what was read of it for real and compared, or why not
  real?:
    | { source: string; compared?: string | undefined; cannot?: string | undefined }[]
    | undefined
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9£$€%]+/g, ' ')
    .trim()

const list = (words: string[]) =>
  words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : (words[0] ?? '')

// What is in a new module and what arrives with it, a line each, read from its draft.
export function holdsOf(dir: string): { label: string; line: string }[] {
  let kit: ReturnType<typeof readKit>
  try {
    kit = readKit(dir)
  } catch {
    return []
  }
  const { manifest, setup } = kit
  const lists = manifest.tables.flatMap((t) => t.views.map((v) => v.name))
  // each page by its title, as the person will see it named
  const pages = pagesOf({ dir }).map((p) => p.title)
  const texts = new Set(manifest.tables.filter((t) => t.text).map((t) => t.name))
  const ships = Object.entries(setup)
    .filter(([, rows]) => rows.length)
    .map(
      ([table, rows]) =>
        `${rows.length} ${texts.has(table) ? 'line' : 'row'}${rows.length === 1 ? '' : 's'} of ${table}`,
    )
  const connectors = manifest.uses.flatMap((u) => (u.connector ? [u.connector] : []))
  return [
    {
      label: 'What is in it',
      line: [
        `${list(manifest.tables.map((t) => t.name))}.`,
        lists.length ? `Lists: ${list(lists)}.` : '',
        pages.length ? `Pages: ${list(pages)}.` : 'No pages.',
      ]
        .filter(Boolean)
        .join(' '),
    },
    ...(ships.length
      ? [{ label: 'Arrives with it', line: `${list(ships)}. Change them there at any time.` }]
      : []),
    ...(manifest.network.length || connectors.length
      ? [
          {
            label: 'It reads',
            line: [
              manifest.network.length ? list(manifest.network) : '',
              connectors.length ? `through ${list(connectors)}` : '',
            ]
              .filter(Boolean)
              .join(', '),
          },
        ]
      : []),
  ]
}

// Each source the draft reads outside Alpha, as the builder said it read it for real: compared only
// where this build's own calls reached it, else why it could not be opened.
function realLook(
  world: World,
  task: string,
  draft: string,
  given: NonNullable<ReadyGiven['real']>,
): { source: string; compared?: string; cannot?: string }[] {
  const sources = sourcesOf(draft)
  const said = (s: string) =>
    given.find((g) => norm(g.source).includes(norm(s)) || norm(s).includes(norm(g.source)))
  const unsaid = sources.filter((s) => !said(s))
  if (unsaid.length)
    throw new Refused(
      `Ready says how each source the module reads was checked on real data (real): ${list(unsaid)} ${unsaid.length === 1 ? 'is' : 'are'} not said. Read a few real items of each and compare them with what your reading makes of them, or say why it cannot be opened here (cannot).`,
    )
  return sources.map((s) => {
    const g = said(s) as NonNullable<ReturnType<typeof said>>
    if (g.compared?.trim()) {
      const read = one(
        world.db,
        "SELECT 1 FROM journal WHERE kind = 'call' AND turn_id LIKE ? AND instr(lower(data), ?) > 0 LIMIT 1",
        `task:${task}:%`,
        s.toLowerCase(),
      )
      if (!read)
        throw new Refused(
          `This build read nothing from ${s}: open a few of its real items first (WebFetch, browse, or its connection), compare them with what your reading makes of them, then put Ready; or say why it cannot be opened here (cannot).`,
        )
      return { source: s, compared: g.compared.trim() }
    }
    return { source: s, cannot: g.cannot?.trim() || 'not opened in this build' }
  })
}

// What Turn it on will do, as code works it out, while the draft is not in yet.
export function turnOnWords(world: World, task: string): string {
  // a draft there: a new module, a change, or a fix once it is on
  if (!hasDraft(world, task)) return ''
  const m = draftManifest(draftDir(world, task))
  const name = typeof m === 'string' ? 'the module' : (m.title ?? m.name)
  const flows = draftWorkflows(world, task)
  const on = flows.filter((f) => f.tried).map((f) => f.name)
  const untried = flows.filter((f) => !f.tried).map((f) => f.name)
  const changing = changeBase(world, task)
  return [
    changing ? `Brings the change into ${name}.` : `Puts ${name} in your Alpha.`,
    on.length
      ? `Switches on ${on.join(', ')}.`
      : flows.length || changing
        ? ''
        : 'Nothing in it runs by itself.',
    untried.length
      ? `${untried.join(', ')} stays paused: no try has run it from start to end yet.`
      : '',
  ]
    .filter(Boolean)
    .join(' ')
}

// Ready, put to the person on one card answered Turn it on. `checked` is the draft's check as it
// came out just now (draft-check.ts): its problems, its tests' results, its untried workflows.
export function openReady(
  world: World,
  turn: string | null | undefined,
  r: ReadyGiven,
  by: { actor: Actor; user: string },
  checked: DraftCheck | null = null,
  starts: string[] = [], // what Turn it on starts keeping of their connections, each in words
): string {
  const task = buildOf(world, turn)
  if (!task) throw new Refused('Ready is for a build on New module, in its own thread.')
  const brief = agreedBrief(world, task)
  if (!brief)
    throw new Refused(
      "Ready comes after the brief: put the brief on a card first (the build tool's brief), and build once the person answers it Build it.",
    )
  if (!hasDraft(world, task))
    throw new Refused('This build has no draft to put in: it was begun before builds had one.')
  const draft = draftDir(world, task)
  // a draft the check faults cannot go in, so it gets no Ready (the core plan, B4)
  const problems = checked?.problems ?? draftProblems(world, draft, changeBase(world, task)?.module)
  if (problems.length)
    throw new Refused(
      `The draft cannot go in as it is: ${problems.join(' ')} Fix it, check again (the build tool's check), and put Ready on its card when the check finds nothing.`,
    )
  // each workflow is run from its first step to its last before it is handed over (rules D17)
  const untried = draftWorkflows(world, task).filter((f) => !f.tried)
  if (untried.length)
    throw new Refused(
      `Try ${untried.map((f) => f.name).join(' and ')} from start to end first (the run tool, workflow: its name, no step, on made-up rows its first step finds), and see that each step hands the next what it needs: Ready comes once a try of the whole, as its code is now, has passed.`,
    )
  // a change says what it changes, worked out from its draft; one that changes nothing is not ready
  const change = changeBase(world, task) ? changeSummary(world, task) : null
  if (change && !change.changes.length)
    throw new Refused(
      'The draft is still as the module was when it was copied: it changes nothing yet. Make the change in the draft, check it, then put Ready.',
    )
  // each check of the brief, as the tests that ran say it: never the builder's own word for it
  const tests = checked?.tests ?? { passed: [], failed: [] }
  const named = (test: string) => test.replace(/^tests\//, '').replace(/\.yaml$/, '')
  const missing: string[] = []
  const unknown: string[] = []
  const unsaid: string[] = []
  const used = new Set<string>()
  const checks = brief.checks.flatMap((check): Ready['checks'] => {
    const given = r.checks.find((g) => {
      const s = norm(g.check)
      return s === norm(check) || s.includes(norm(check)) || norm(check).includes(s)
    })
    if (!given) {
      missing.push(check)
      return []
    }
    if (given.test?.trim()) {
      const test = named(given.test.trim())
      used.add(test)
      const failed = tests.failed.find((f) => f.name === test)
      if (failed) return [{ check, result: 'failed', how: failed.why }]
      if (tests.passed.includes(test))
        return [{ check, result: 'passed', how: `Its test passes: ${checkWords(test)}.` }]
      unknown.push(test)
      return []
    }
    if (given.cannot?.trim()) return [{ check, result: 'cannot prove', how: given.cannot.trim() }]
    unsaid.push(check)
    return []
  })
  if (missing.length)
    throw new Refused(
      `Ready lists every check of the brief the person answered, each with the test that proves it or why no test can. It leaves out: ${missing.map((m) => `“${m}”`).join(', ')}.`,
    )
  if (unsaid.length)
    throw new Refused(
      `Each check names the test that proves it (test: its name, tests/<name>.yaml in the draft), or says why no test can (cannot). Neither is given for: ${unsaid.map((m) => `“${m}”`).join(', ')}.`,
    )
  if (unknown.length)
    throw new Refused(
      `The draft keeps no test called ${unknown.join(' or ')} (tests/<name>.yaml): write it and check the draft (the build tool's check), or name the test that is there.`,
    )
  const real = realLook(world, task, draft, r.real ?? [])
  // a module that works is what Ready hands over (Kenil, 2 Dec): a test that fails is fixed first,
  // and stays failing only with what could not be fixed, and why, said. It does not block.
  const failing = tests.failed.filter((f) => !used.has(f.name))
  const failed = checks.filter((c) => c.result === 'failed')
  if ((failed.length || failing.length) && !r.not_done?.trim())
    throw new Refused(
      `${[...failed.map((c) => `“${c.check}”`), ...failing.map((f) => checkWords(f.name))].join(', ')} ${failed.length + failing.length === 1 ? 'fails' : 'fail'}: fix it and check again, and put Ready on its card when it passes. Only when you cannot fix it, say what and why in not_done.`,
    )
  // what the builder assumed, where the person skipped its questions: from the brief it kept
  const assumed = skipped(world, task)
    ? (keptBrief(world, task)?.know ?? [])
        .filter((k) => k.from === 'assumed')
        .map((k) => `${k.what}: ${k.answer}`)
    : []
  const holds = [
    ...(change ? [] : holdsOf(draft)),
    ...(starts.length
      ? [{ label: 'Starts keeping', line: `${starts.join('; ')}. Nothing else is copied.` }]
      : []),
  ]
  // named as the brief named it; the task's title is the person's first words
  const name = brief.name ?? (world.tasks.get(task)?.title ?? '').slice(BUILD_TITLE.length)
  const mark = { passed: '✓', failed: '✗', 'cannot prove': '–' } as const
  const flows = draftWorkflows(world, task).map(
    (f) => `**${f.name}**, ${f.starts}: ${f.steps.join(' → ')}`,
  )
  const fails = failed.length + failing.length
  const detail = [
    ...(fails
      ? [
          `**${fails} test${fails === 1 ? '' : 's'} fail${fails === 1 ? 's' : ''}**\n\n${bullets([...failed.map((c) => `${c.check}: ${c.how}`), ...failing.map((f) => `${checkWords(f.name)}: ${f.why}`)])}`,
        ]
      : []),
    ...(r.not_done?.trim() ? [`**What was not done, and why**\n\n${r.not_done.trim()}`] : []),
    ...(assumed.length
      ? [`**Assumed, since you skipped the questions**\n\n${bullets(assumed)}`]
      : []),
    ...(r.built.length ? [`**What was built**\n\n${bullets(r.built)}`] : []),
    ...(real.length
      ? [
          `**Checked on real data**\n\n${real.map((x) => `- ${x.compared ? '✓' : '–'} ${x.source}: ${x.compared ? x.compared : `not checked on real data: ${x.cannot}`}`).join('\n')}`,
        ]
      : []),
    `**How we know it works**\n\n${checks
      .map(
        (c) =>
          `- ${mark[c.result]} ${c.check.trim()}: ${c.result === 'cannot prove' ? 'no test can show it' : c.result}. ${c.how.trim()}`,
      )
      .join('\n')}`,
    ...holds.map((h) => `**${h.label}**\n\n${h.line}`),
    ...(r.needs?.trim() ? [`**What it needs from you**\n\n${r.needs.trim()}`] : []),
    ...(change ? [`**What changes**\n\n${bullets(change.changes)}`] : []),
    ...(change?.kept.length
      ? [
          `**Stays as it is**\n\nChanged since this build began, so left alone: ${change.kept.join(', ')}`,
        ]
      : []),
    `**Turn it on**\n\n${turnOnWords(world, task)}${flows.length ? `\n\n${bullets(flows)}` : ''}`,
  ].join('\n\n')
  for (const c of cardsOf(world, task, READY).filter((x) => x.state === 'waiting'))
    world.cards.withdraw(c.id, by.actor, 'A newer Ready takes its place.')
  const kept: Ready = {
    ...(r.not_done?.trim() ? { not_done: r.not_done.trim() } : {}),
    built: r.built,
    checks,
    ...(r.needs?.trim() ? { needs: r.needs.trim() } : {}),
    ...(real.length ? { real } : {}),
    ...(change ? { changes: change.changes, kept: change.kept } : {}),
    ...(holds.length ? { holds } : {}),
    ...(assumed.length ? { assumed } : {}),
    ...(failing.length ? { failing } : {}),
  }
  // a fix once it is on goes by the module it fixes
  const mend = mendOf(world, task)
  const made = builtFrom(world, task)
  const card = world.cards.open({
    kind: 'question',
    words: mend
      ? `A fix to ${world.shape.module(made ?? '')?.name ?? name.trim()} is ready`
      : `${name.trim() || 'The module'} is ready`,
    detail,
    options: [TURN_IT_ON],
    call: { tool: READY, input: { task, ...kept } },
    actor: by.actor,
    user: by.user,
    turn: turn ?? null,
  })
  return `Ready is on a card (${card.id}). ${change ? 'The module is as it was' : "Nothing of the build is in the person's Alpha"} until they press Turn it on.`
}
