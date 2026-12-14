// The journeys runner: a journey is a YAML file of steps and checks on the world, run on a fresh
// tenant of its own with the real model; checks read the world, not the model's prose. One run of
// one journey is here (runOne), its report in docs/journeys/; main.ts runs one, N times or a
// folder. A client's journeys, paths and reports live in its own repository (--from ../<client>).
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { extname, join, resolve } from 'node:path'
import { BrowserEngine, MemorySecrets } from '@alpha/connector-sdk'
import { parse } from 'yaml'
import type { WaitingRuleView } from '../api/types.ts'
import { config } from '../config.ts'
import { linkShared, loadConnector, loadSet, STANDARD_DIR } from '../connectors/discover.ts'
import { ConnectorService } from '../connectors/service.ts'
import { revertAll } from '../connectors/takeback.ts'
import { askModel } from '../engine/ask.ts'
import { ClaudeCodeProvider } from '../engine/claudecode.ts'
import { Engine } from '../engine/engine.ts'
import { tokenRoute, unsetRoute } from '../engine/route.ts'
import { stillReading } from '../files/documents.ts'
import { automations } from '../modules/automations.ts'
import { checkChanged } from '../modules/checks.ts'
import { DRAFT, Drafts } from '../modules/drafts.ts'
import { REVIEW } from '../modules/reviews.ts'
import { connectionsOf } from '../modules/runs/acts.ts'
import { AutomationRunner } from '../modules/runs/index.ts'
import { keepAlphaAgents } from '../modules/shipped.ts'
import { switchOn } from '../plugins/plugins.ts'
import { verify } from '../world/audit.ts'
import { Refused } from '../world/kinds.ts'
import { MAINTAINED_SHAPE } from '../world/maintained.ts'
import { undoable } from '../world/records/index.ts'
import { World } from '../world/world.ts'
import { accountCheck, accountStep } from './account-steps.ts'
import { bridgeStep } from './bridge-step.ts'
import { buildCheck } from './build-checks.ts'
import { build } from './build-steps.ts'
import { judge } from './checks.ts'
import { exportCheck } from './export-checks.ts'
import { fillSite, fixturesFor } from './fixtures.ts'
import { AS_WINDOW, pagesFor } from './headers.ts'
import { idleOf, rewrite, rulesText, runNow, stillRunning, switchLine } from './idle.ts'
import { interviewCheck } from './interview-checks.ts'
import { Journey } from './journey.ts'
import { kitStep } from './kit-step.ts'
import { interview, press, turnEnds } from './plugin-steps.ts'
import { filledCopy, type Site, serve } from './site.ts'
import { spentIn } from './spent.ts'
import { personNamed, storyCheck, storyStep } from './story-steps.ts'
import { closeTravel, travelCheck, travelStep } from './travel-steps.ts'
import { webCheck } from './web-checks.ts'
import { inWindow, isWindowStep, TAKEN_BACK, takenBack } from './window.ts'

const ROOT = join(import.meta.dirname, '..', '..', '..')

// What a dropped file is, by its name, as the window's drop says it.
const MIME: Record<string, string> = {
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.csv': 'text/csv',
  '.pdf': 'application/pdf',
}

// Where the journeys are and where their reports go: this repository's, or a client's (--from).
export function placesOf(args: string[]): { journeys: string; base: string } {
  const fromAt = args.indexOf('--from')
  const journeys = fromAt >= 0 ? resolve(ROOT, args[fromAt + 1] ?? '') : join(ROOT, 'journeys')
  return { journeys, base: fromAt >= 0 ? resolve(journeys, '..') : ROOT }
}

export const stampOf = () =>
  new Date().toISOString().slice(0, 16).replace('T', '-').replace(':', '')

// One run of one journey on a fresh world: whether it passed, and its report.
export async function runOne(
  name: string,
  args: string[],
  run: { at: number; of: number } = { at: 1, of: 1 },
): Promise<{ passed: boolean; report: string; seconds: number; usd: number | null }> {
  // Alpha's prompt alone is the default; --appended tries it on Claude Code's own
  const prompt = args.includes('--appended') ? 'appended' : 'alone'
  const { journeys, base } = placesOf(args)
  const journey = Journey.parse(parse(readFileSync(join(journeys, `${name}.yaml`), 'utf8')))
  // a journey whose every check waits is not run: nothing in it can hold yet
  const checks = journey.steps.flatMap((s) => s.checks)
  if (checks.length && checks.every((c) => c.waits)) {
    const on = [...new Set(checks.map((c) => c.waits))].sort().join(', ')
    return { passed: true, report: `not run: every check waits on ${on}`, seconds: 0, usd: 0 }
  }
  const stamp = `${stampOf()}${run.of > 1 ? `-run${run.at}` : ''}`
  // Outside $TMPDIR, so the sandbox is as it is for the person.
  const home = join(homedir(), '.alpha-journeys', `${stamp}-${name}-${prompt}`)
  rmSync(home, { recursive: true, force: true })
  // the recorded answers, in the repository's own folder, which a connector's sandbox can read
  const answers = join(ROOT, '.data', 'journey-answers', `${stamp}-${name}-${prompt}`)
  const world = await World.open(join(home, 'tenants', 't_journey'))
  const user = world.owner('Kenil')
  // The browser Alpha reads with, kept with the repository's test data so it is set up once.
  const limits = config.limits()
  const browser = new BrowserEngine({
    browsers: join(ROOT, '.data', 'browsers'),
    profiles: join(home, 'browser-profiles'),
    pace: { minMs: limits.browser_pace_min_ms, maxMs: limits.browser_pace_max_ms },
    only: ['127.0.0.1', 'localhost'], // never a real site: the made-up ones served on this Mac
  })
  const connectors = new ConnectorService(world, {
    secrets: new MemorySecrets(),
    browser: () => browser,
    fixtures: fixturesFor(join(ROOT, 'journeys', 'fixtures'), journey.fixtures, answers),
    known: (await loadSet(STANDARD_DIR)).connectors,
  })
  const lookOver = askModel(world.paths.dir, 'lookingOver')
  const runner = new AutomationRunner(world, () => browser, { owner: user.id, lookOver })
  const drafts = new Drafts(
    world,
    { send: (connector, message) => connectors.runTool(connector, 'send', { ...message }) },
    user,
    (automation, module) => {
      const a = automations(world, module).find((x) => x.name === automation)
      if (a) void runner.runAutomation(a).catch(() => undefined)
    },
  )
  runner.drafts = drafts
  runner.connections = connectionsOf(connectors, world)
  // a fresh Alpha's: no way to Claude until the story's Claude chapter is given the runner's token
  const routed =
    journey.claude === 'unset' ? await unsetRoute(world, home) : await tokenRoute(world, home)
  // the plugins this Alpha has switched on, and only those (rules P1)
  const asker = new ClaudeCodeProvider({ ...routed, askDir: world.paths.dir })
  const on = await switchOn(journey.plugins ?? [], {
    world,
    user,
    home,
    region: () => null,
    ask: async (system, prompt, schema) => ({
      answer: (await asker.ask(system, prompt, schema, config.models().asks.plugins)).answer,
    }),
    connectors,
  })
  const engine = new Engine(world, {
    prompt,
    connectors,
    hands: {
      browser: () => browser,
      runner,
      browsers: join(ROOT, '.data', 'browsers'),
      drafts,
      plugins: (agent, here) => on.plugins.toolsFor(agent, here),
    },
    starts: () => on.plugins.startBlocks(),
    ...routed,
  })
  on.plugins.engine = engine
  // a fresh Alpha is given Claude in its story as a server is, by a token: the run's own
  if (journey.claude === 'unset' && !process.env.CLAUDE_CODE_OAUTH_TOKEN)
    on.problems.push(
      'This journey gives its fresh Alpha a Claude token in Set up Alpha, and none was handed to the run: set CLAUDE_CODE_OAUTH_TOKEN, as the journeys on a server have it.',
    )
  if (!on.problems.length) await on.plugins.keepKits({ actor: { kind: 'system' }, user: user.id })
  if (journey.alpha_agents)
    await keepAlphaAgents(world, { actor: { kind: 'system' }, user: user.id })
  let site: Site | null = null
  const computer: Parameters<typeof bridgeStep>[1] = { standIn: null }
  // the journey's own folder, for a made-up connector's account ({tmp})
  const tmp = mkdtempSync(join(tmpdir(), 'alpha-journey-tmp-'))
  const idle = idleOf(engine, user.id, config.limits().journey_step_minutes * 60_000)

  const report: string[] = [
    `# Journey ${journey.name}: ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`,
    '',
    journey.title,
    '',
    `Fresh tenant, model ${config.models().desk}, on Claude Code, Alpha's prompt ${prompt === 'alone' ? 'alone' : 'appended to Claude Code’s'}${journey.plugins?.length ? `, with ${journey.plugins.join(', ')} switched on` : ''}.`,
    '',
    ...on.problems.map((p) => `**${p}**\n`),
  ]
  // the window's own routes, in this process, for a step the person takes on a page
  const { page, close: closePages } = pagesFor(engine, world, user, on.plugins)
  // the story's steps and checks: {site} as the made-up site, {claude} as the runner's own token
  const storyHere = {
    world,
    owner: user,
    app: page,
    limit: config.limits().journey_step_minutes * 60_000,
    fill: (w: string) =>
      w
        .replaceAll('{site}', site?.url ?? '{site}')
        .replaceAll('{claude}', process.env.CLAUDE_CODE_OAUTH_TOKEN ?? ''),
  }
  const asWindow = AS_WINDOW
  // a plugin named that did not load fails the journey before its first step
  let passed = !on.problems.length
  const started = Date.now()
  const limit = config.limits().journey_step_minutes * 60_000
  for (const [i, step] of (passed ? journey.steps : []).entries()) {
    const t0 = Date.now()
    // a sentence said and a card a turn opened answered start a desk turn (a Save approved in
    // Permissions too); a draft, a maintained kit's card (M4), a scheduled run's or none does not
    const first = step.answer ? world.cards.waiting(user.id)[0] : undefined
    const speaker = personNamed(world, user, step.as) // the owner, or the member it names
    const onTurn = !!first?.turn && ![DRAFT, MAINTAINED_SHAPE].includes(first.call?.tool ?? '')
    const turns = !!step.say || !!step.approve_rule || onTurn
    const done = turns ? idle(speaker.id) : Promise.resolve(true)
    let what: string
    if (step.say) {
      const words = site ? step.say.replaceAll('{site}', site.url) : step.say
      const m = step.in ? world.shape.module(step.in) : undefined
      if (step.in && !m) throw new Error(`Step ${i + 1}: no module ${step.in} to say it in.`)
      what = `Said “${words}”${m ? ` in ${m.name}` : ''}${step.as ? ` as ${step.as}` : ''}`
      const agent = step.to ? world.agents.byName(step.to) : undefined
      if (step.to && !agent) throw new Error(`Step ${i + 1}: no agent ${step.to} to say it to.`)
      const named = (step.named ?? []).map((n) => world.agents.byName(n)?.id ?? n)
      engine.say(speaker, words, m ? { id: m.id, name: m.name } : null, agent?.id, named)
    } else if (step.answer) {
      const card = world.cards.waiting(user.id)[0]
      // no card to answer fails the journey, and the journeys after it still run
      if (!card) {
        passed = false
        what = `**No card was waiting to answer with ${step.answer.choice}.**`
      } else {
        what = `Answered “${card.words}” with ${step.answer.choice}${step.answer.always ? ', and always' : ''}`
        if (step.answer.on_page) {
          // the card's page as the window opens it, by its id, and answered through its route
          const shown = await page().inject({ url: `/api/cards/${card.id}`, headers: asWindow })
          what += ', on its own page'
          if (shown.statusCode !== 200) {
            passed = false
            what = `**The card's own page did not open: ${shown.json().problem}**`
          } else
            await page().inject({
              method: 'POST',
              url: `/api/cards/${card.id}`,
              headers: asWindow,
              payload: { answer: step.answer.choice },
            })
        } else if (card.call?.tool === DRAFT)
          await (step.answer.always
            ? drafts.send(card.id, null, user, true)
            : engine.answerDraft(user, card.id, step.answer.choice))
        else engine.answer(user, card.id, step.answer.choice, step.answer.always ?? false)
      }
    } else if (step.review) {
      const review = step.review
      const cards = world.cards
        .waiting(user.id)
        .filter((c) => c.call?.tool === REVIEW && (!review.words || c.words.includes(review.words)))
      if (!cards.length) throw new Error(`Step ${i + 1}: no card of rows is waiting.`)
      for (const c of cards)
        runner.reviews.choose(c.id, 'rest', review.choice, {
          actor: { kind: 'person', id: user.id },
          user: user.id,
        })
      what = `Decided ${cards.length} card${cards.length === 1 ? '' : 's'} of rows: ${review.choice} for every row`
    } else if (step.folder) {
      const dir = join(home, 'folder')
      mkdirSync(dir, { recursive: true })
      const from = resolve(base, step.folder.from)
      const names = readdirSync(from).filter(
        (n) => !step.folder?.only || n.includes(step.folder.only),
      )
      for (const n of names) copyFileSync(join(from, n), join(dir, n))
      what = `Gave Alpha a folder of ${names.length} file${names.length === 1 ? '' : 's'} from ${step.folder.from}`
      // the connector that takes a place on this Mac, whatever it is called
      const place = connectors.known().find((c) => c.manifest.auth === 'path')?.manifest.name
      if (!place) throw new Error('No loaded connector takes a folder.')
      await engine.connect(user, place, dir, null, true)
      await connectors.sync(world.connections.find(place, dir)?.id ?? '')
      await stillReading()
    } else if (step.drop) {
      const d = step.drop
      const t = world.shape.table(d.on.table)
      const row = t
        ? world.records.list(t.id).find((r) => world.rowName(t, r.values) === d.on.row)
        : undefined
      // no row to drop on fails the journey, and the journeys after it still run
      if (!t || !row) {
        passed = false
        what = `**No row ${d.on.row} in ${d.on.table} to drop files on.**`
      } else {
        const from = resolve(base, d.from)
        const names = readdirSync(from).filter((n) => !d.only || n.includes(d.only))
        for (const n of names) {
          const out = engine.drop(
            user,
            readFileSync(join(from, n)),
            n,
            MIME[extname(n)] ?? 'application/octet-stream',
          )
          world.placeFile(out.file.hash, row.id, null, {
            actor: { kind: 'person', id: user.id },
            user: user.id,
          })
        }
        await stillReading()
        what = `Dropped ${names.length} file${names.length === 1 ? '' : 's'} from ${d.from} on ${d.on.row} in ${d.on.table}`
      }
    } else if (step.connect) {
      const { connector, account, kept } = step.connect
      what = `Connected ${connector} for ${account}, on recorded answers${kept ? '' : ', nothing kept'}`
      await engine.connect(user, connector, account, 'recorded', kept)
      await connectors.sync(world.connections.find(connector, account)?.id ?? '')
    } else if (step.connector) {
      const c = step.connector
      const dir = filledCopy(
        resolve(base, c.from),
        site?.url ?? 'http://127.0.0.1:9',
        /\.(js|json)$/,
      )
      // the SDK and zod, linked to the core's own copies, as an added connector's are
      linkShared(dir)
      const loaded = await loadConnector(
        dir,
        connectors.known().map((k) => k.manifest.name),
      )
      for (const k of loaded) connectors.add(k)
      const name = loaded[0]?.manifest.name ?? ''
      const account = c.account.replaceAll('{tmp}', tmp)
      what = `Added the made-up connector ${name} and connected it for ${account}`
      const made = await engine.connect(user, name, account, null, true)
      if (made.state === 'connected') await connectors.sync(made.id)
    } else if (step.customer_does) {
      writeFileSync(join(tmp, step.customer_does), 'done\n')
      what = `The customer did their step: ${step.customer_does}`
    } else if (step.try_again) {
      const k = world.connections.list().find((x) => x.connector === step.try_again)
      if (!k) throw new Error(`No connection of ${step.try_again} to try again.`)
      await connectors.sync(k.id)
      what = `Tried ${step.try_again} again`
    } else if (step.rename) {
      const t = world.shape.table(step.rename.table)
      if (!t) throw new Error(`Step ${i + 1}: no table ${step.rename.table} to rename.`)
      what = `Renamed the table ${step.rename.table} to ${step.rename.to}, as the person does`
      // a managed module refuses it (M2): said, and judged by the step's checks
      try {
        world.shape.rename({ table: t.id }, step.rename.to, {
          actor: { kind: 'person', id: user.id },
          user: user.id,
        })
      } catch (err) {
        if (!(err instanceof Refused)) throw err
        what += `: refused: ${err.message}`
      }
    } else if (step.switch || step.rules_text || step.rewrite) {
      const out = step.switch
        ? await switchLine(world, page(), asWindow, step.switch)
        : step.rules_text
          ? await rulesText(world, page(), asWindow, step.rules_text)
          : await rewrite(world, page(), asWindow, step.rewrite as never, idle)
      passed &&= out.ok
      what = out.what
    } else if (step.approve_rule) {
      const m = world.shape.module(step.approve_rule)
      if (!m) throw new Error(`Step ${i + 1}: no module ${step.approve_rule}.`)
      const waiting = (
        await page().inject({ url: `/api/rules/waiting?module=${m.id}`, headers: asWindow })
      ).json() as WaitingRuleView[]
      const r = waiting[0]
      if (!r) {
        passed = false
        what = `**No rule was waiting in Permissions for ${m.name}.**`
      } else {
        await page().inject({
          method: 'POST',
          url: `/api/cards/${r.card}`,
          headers: asWindow,
          payload: { answer: r.yes },
        })
        what = `Approved “${r.words}” in Permissions for ${m.name}`
      }
    } else if (step.read_now) {
      const ks = world.connections.list().filter((x) => x.connector === step.read_now)
      if (!ks.length) throw new Error(`No connection of ${step.read_now} to read.`)
      for (const k of ks) await engine.sync(user, k.id)
      what = `Pressed Sync on ${step.read_now}`
    } else if (step.site) {
      const dir = resolve(base, step.site.from)
      const state = step.site.state ?? null
      if (site?.dir === dir) site.state = state
      else site = await serve(dir, state)
      fillSite(answers, site.url)
      what = `Served the made-up site ${step.site.from}${state ? ` in its ${state} state` : ''} at ${site.url}`
    } else if (isWindowStep(step)) {
      const took = await inWindow(page(), world, step)
      passed &&= took.ok
      what = took.what
    } else if (step.run_now) {
      what = await runNow(world, runner, user, step.run_now, i)
    } else if (step.bridge) {
      const out = await bridgeStep(
        step.bridge,
        computer,
        world,
        engine,
        user,
        connectors,
        tmp,
        answers,
      )
      passed &&= out.ok
      what = out.what
    } else if (step.plugin) {
      const out = await press(page(), step.plugin)
      // a button may start a turn: Start opens a conversation
      if (out.ok && step.plugin.post && !(await turnEnds({ engine, user, limit })))
        out.what += ': **the turn did not finish.**'
      passed &&= out.ok
      what = out.what
    } else if (step.story) {
      const out = await storyStep(step.story, storyHere)
      // an act may start the model's work (the website read, the draft): it goes on behind
      passed &&= out.ok
      what = out.what
    } else if (step.accounts) {
      const out = await accountStep(step.accounts, storyHere)
      passed &&= out.ok
      what = out.what
    } else if (step.member) {
      world.accounts.add(step.member.name, step.member.email, {
        actor: { kind: 'person', id: user.id },
        user: user.id,
      })
      what = `The owner added ${step.member.name} (${step.member.email})`
    } else if (step.interview || step.build || step.travel) {
      // an agent's cards answered as they come (an interview's, a build's), or a module travelling
      const here = { world, user, engine, app: () => page(), limit, site: site?.url ?? null, base }
      const out = step.travel
        ? await travelStep(step.travel, { ...here, owner: user, home })
        : step.build
          ? await build(step.build, here)
          : await interview(step.interview as NonNullable<typeof step.interview>, here)
      passed &&= out.ok
      what = out.what
    } else if (step.days_pass) {
      world.daysOn += step.days_pass // what Alpha knows moves on; nothing runs for it
      what = `${step.days_pass} days passed`
    } else if (step.due) {
      // so many days on, as the core's tick: what comes due, changed modules checked (D21)
      const days = typeof step.due === 'object' ? step.due.days : 0
      await runner.runDue(Date.now() + days * 86_400_000).then(() => checkChanged(world, user.id))
      const ran = runner.runs(5).filter((r) => r.startedAt >= new Date(t0).toISOString())
      what = `The scheduler's tick: ${ran.map((r) => r.words).join('; ') || 'nothing was due'}`
    } else if (step.kit) {
      // a kit the core refuses fails the journey, and the journeys after it still run
      try {
        const from = resolve(base, step.kit.from)
        what = await kitStep(world, step.kit, from, home, user.id, site?.url)
      } catch (err) {
        if (!(err instanceof Refused)) throw err
        passed = false
        what = `**Could not install the kit ${step.kit.from}:** ${err.message}`
      }
    } else if (step.revert) {
      // the newest turn that wrote rows, noted a memory or did what can be taken back outside Alpha
      const rows = world.lines({ kinds: TAKEN_BACK }).filter(takenBack)
      const target =
        step.revert === 'last_run'
          ? { run: runner.runs(20).find((r) => undoable(world.records, { run: r.id }))?.id ?? '' }
          : step.revert === 'last_turn'
            ? { turn: rows.filter((l) => l.turn && !l.run).at(-1)?.turn ?? '' }
            : { line: world.lines({ kinds: ['reverted'] }).at(-1)?.id ?? 0 }
      const person = { actor: { kind: 'person' as const, id: user.id }, user: user.id }
      // a revert refused fails the journey, and the journeys after it still run
      try {
        const undone = await revertAll(
          world,
          connectors,
          target,
          person,
          `the ${step.revert.replace('_', ' ')}`,
        )
        what = `Reverted the ${step.revert.replace('_', ' ')}: ${[undone.words, ...undone.left].join(' ')}`
      } catch (err) {
        if (!(err instanceof Refused)) throw err
        passed = false
        what = `**Could not revert the ${step.revert.replace('_', ' ')}:** ${err.message}`
      }
    } else if (step.merge || step.unmerge) {
      const person = { actor: { kind: 'person' as const, id: user.id }, user: user.id }
      const named = (name: string) => {
        const p = world.db
          .prepare("SELECT id FROM people WHERE kind = 'person' AND lower(name) = lower(?)")
          .get(name) as { id: string } | undefined
        if (!p) throw new Error(`No one called ${name} to merge.`)
        return p.id
      }
      if (step.merge) {
        world.people.merge(named(step.merge.keep), named(step.merge.other), person)
        what = `Merged ${step.merge.other} into ${step.merge.keep}`
      } else {
        world.people.unmerge(named(step.unmerge as string), person)
        what = `Unmerged ${step.unmerge}`
      }
    } else throw new Error(`Step ${i + 1} neither says, answers, nor connects.`)
    const finished = await done
    // agents asking each other go on after the first turn ends
    for (let w = 0; w < 3000 && engine.working(user); w++)
      await new Promise((ok) => setTimeout(ok, 200))
    // a run the step started (on a task, Turn it on) ends before the world is judged, in its minutes;
    // one waiting on its agent's task goes on at a later step's tick
    for (let w = 0; w < limit / 200 && stillRunning(world); w++)
      await new Promise((ok) => setTimeout(ok, 200))
    const reply = world.lines({ user: speaker.id, kinds: ['replied', 'error'] }).at(-1)
    const steps = world
      .lines({ user: speaker.id, kinds: ['call'] })
      .filter((l) => l.turn === reply?.turn)
    // what the world spent so far: Claude Code's own cost
    const tokens = spentIn(world).words
    report.push(`## ${i + 1}. ${what}`, '')
    if (step.say || step.answer) {
      report.push(
        `${finished ? '' : '**The turn did not finish.** '}Reply (${((Date.now() - t0) / 1000).toFixed(1)} s): ${reply?.words ?? '(none)'}`,
        '',
      )
      if (steps.length) report.push(`Steps: ${steps.map((s) => s.words).join('; ')}.`, '')
      report.push(`Spent so far: ${tokens}.`, '')
    } else report.push(`Took ${((Date.now() - t0) / 1000).toFixed(1)} s.`, '')
    for (const check of step.checks) {
      const o =
        (await travelCheck(check, { world, owner: user, app: () => page() })) ??
        webCheck(check, site, world) ??
        (await buildCheck(check, world)) ??
        (await storyCheck(check, storyHere)) ??
        (await accountCheck(check, storyHere)) ??
        (await exportCheck(check, storyHere)) ??
        (await interviewCheck(check, { world, user, app: () => page(), plugins: on.plugins })) ??
        (await judge(world, speaker, check))
      passed &&= check.waits ? !o.ok : o.ok
      const mark = !check.waits
        ? o.ok
          ? 'pass'
          : '**FAIL**'
        : o.ok
          ? '**FAIL** (holds now: take off waits)'
          : `waits on ${check.waits}`
      report.push(`- ${mark}: ${o.check} (saw ${o.saw})`)
    }
    report.push('')
    if (!finished) {
      passed = false
      break
    }
  }
  const spent = spentIn(world)
  report.splice(
    5,
    0,
    `**${passed ? 'Passed' : 'Failed'}** in ${((Date.now() - started) / 1000).toFixed(0)} s, ${spent.usd === null ? 'cost partly unpriced' : `$${spent.usd.toFixed(2)}`}.`,
    '',
  )
  const tables = world.shape.tables()
  // whatever the journey did, the journal and the rows it wrote still agree (rules A4)
  const chain = verify(world.db)
  passed &&= chain.ok
  report.push(
    chain.ok
      ? `The journal verifies, rows included: ${chain.lines} lines.`
      : `**FAIL: the journal does not verify at line ${chain.at}: ${chain.why}.**`,
    '',
  )
  report.push('## The world after', '')
  for (const t of tables) {
    report.push(`${t.name}: ${t.fields.map((f) => `${f.name} (${f.kind})`).join(', ')}`, '')
    for (const r of world.records.list(t.id))
      report.push(
        `- ${Object.entries(r.values)
          .map(([k, v]) => `${k} ${JSON.stringify(v)} [${r.provenance[k]?.kind}]`)
          .join(', ')}`,
      )
    report.push('')
  }
  const out = join(base, 'docs', 'journeys', `${stamp}-${name}-${prompt}.md`)
  mkdirSync(join(base, 'docs', 'journeys'), { recursive: true })
  writeFileSync(out, `${report.join('\n').trim()}\n`)
  await closePages()
  await closeTravel(world)
  await computer.standIn?.close()
  engine.close()
  await browser.close()
  site?.server.close()
  world.close()
  rmSync(answers, { recursive: true, force: true })
  if (!args.includes('--keep')) rmSync(home, { recursive: true, force: true })
  console.log(`${passed ? 'passed' : 'FAILED'}: ${out}`)
  return {
    passed,
    report: out,
    seconds: Math.round((Date.now() - started) / 1000),
    usd: spent.usd,
  }
}
