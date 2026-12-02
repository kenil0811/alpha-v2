// The core: one process, listening on loopback.
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { BrowserEngine } from '@alpha/connector-sdk'
import { BACK } from './api/routes/signin.ts'
import { buildServer } from './api/server.ts'
import { bridges } from './bridge/hub.ts'
import { computerSites } from './bridge/sites.ts'
import { config } from './config.ts'
import { fetchFiles, fileSources } from './connectors/carried.ts'
import { handsFor } from './connectors/computers.ts'
import { loadSet, STANDARD_DIR } from './connectors/discover.ts'
import { ConnectorService } from './connectors/service.ts'
import { SignIn } from './connectors/signin.ts'
import { takeRestartNote } from './data.ts'
import { answersWith } from './engine/ask.ts'
import { ClaudeCodeProvider } from './engine/claudecode.ts'
import { Engine } from './engine/engine.ts'
import { ModelRoute } from './engine/route.ts'
import { Intake } from './files/intake.ts'
import type { Ask } from './files/reading.ts'
import { readInstall, writeInstall } from './install.ts'
import { logToFile } from './log.ts'
import { automations } from './modules/automations.ts'
import { checkChanged } from './modules/checks.ts'
import { keepDefaults } from './modules/defaults.ts'
import { Drafts } from './modules/drafts.ts'
import { checkSigned } from './modules/kits/index.ts'
import { installInbox } from './modules/packs.ts'
import { AutomationRunner } from './modules/runs/index.ts'
import { keepAlphaAgents } from './modules/shipped.ts'
import { platformHere } from './platform/index.ts'
import { switchOn } from './plugins/plugins.ts'
import { backupJob } from './scheduler/jobs.ts'
import { Scheduler } from './scheduler/scheduler.ts'
import { Setup } from './setup.ts'
import type { Trust } from './signing.ts'
import { fold, verify } from './world/audit.ts'
import { readManifests } from './world/backups.ts'
import { setHomeRegion } from './world/phones.ts'
import { expire } from './world/records/index.ts'
import { syncTabNeeds } from './world/tabs/needs.ts'
import { endStaleMakes } from './world/tabs/results.ts'
import { syncAllTabs } from './world/tabs/store.ts'
import { tenantDir, World } from './world/world.ts'

const home = process.env.ALPHA_HOME
if (!home) {
  console.error('ALPHA_HOME is not set: say where Alpha keeps its data before starting the core.')
  process.exit(1)
}
mkdirSync(home, { recursive: true })
// What the installer knows about this Alpha (alpha.yaml), the environment overriding it.
const install = readInstall(home)
if (install.logs) logToFile(install.logs)

// One core per data folder: a second one is refused in a sentence, and a lock left by one that
// stopped without saying so is taken over.
const lock = join(home, 'core.lock')
if (existsSync(lock)) {
  const pid = Number(readFileSync(lock, 'utf8').trim())
  let alive = false
  try {
    if (pid && pid !== process.pid) {
      process.kill(pid, 0)
      alive = true
    }
  } catch {}
  if (alive) {
    console.error(
      `Alpha is already running on this Mac with its data in ${home} (process ${pid}). Open it, or stop it first.`,
    )
    process.exit(1)
  }
}
writeFileSync(lock, String(process.pid))
process.on('exit', () => {
  try {
    if (readFileSync(lock, 'utf8').trim() === String(process.pid)) rmSync(lock)
  } catch {}
})

// The core started again: under the login item (install.sh says so in its plist) an
// unsuccessful exit brings it back; started by hand, it starts itself again, the lock handed
// over first. After a restore, a removal, or a failure nothing caught.
function restartSelf(): void {
  if (process.env.ALPHA_LOGIN_ITEM === '1') process.exit(3)
  rmSync(lock, { force: true })
  spawn(process.execPath, process.argv.slice(1), {
    detached: true,
    stdio: 'inherit',
    env: process.env,
    cwd: process.cwd(),
  }).unref()
  process.exit(0)
}

// A failure nothing caught (a pipe closed under a write, a library's own error) is said in the
// log with its stack and the core comes back, rather than staying down until someone looks.
let restarting = false
const lastResort = (what: string) => (err: unknown) => {
  if (restarting) return
  restarting = true
  const words = err instanceof Error ? (err.stack ?? err.message) : String(err)
  console.error(`The core stopped on ${what} nothing caught: ${words}\nStarting again.`)
  setTimeout(restartSelf, 200)
}
process.on('uncaughtException', lastResort('an error'))
process.on('unhandledRejection', lastResort('a rejected promise'))

// The per-install token: the shell passes it to the window; until the shell exists, the address
// printed below carries it.
const tokenFile = join(home, 'token')
if (!existsSync(tokenFile))
  writeFileSync(tokenFile, randomBytes(24).toString('hex'), { mode: 0o600 })
const token = readFileSync(tokenFile, 'utf8').trim()

// The computer's own pieces (secrets, notifications, keeping awake, settings, the person's
// name, the region): the Mac's here, the plain ones elsewhere.
const platform = platformHere()
setHomeRegion(platform.region())
const port = install.port
const windowPort = port + 1
const tenant = tenantDir(home, install.tenant)
const world = await World.open(tenant)
// the journal's chain, checked at every start: a break is said, never hidden
const chainCheck = verify(world.db, readManifests(world.paths.backups))
if (!chainCheck.ok) {
  const words = `The journal's chain is broken at line ${chainCheck.at}: ${chainCheck.why}. A line was changed or removed outside Alpha.`
  console.error(words)
  world.line({ actor: { kind: 'system' }, kind: 'journal_check', words, data: chainCheck })
}
const user = world.owner(install.owner ?? platform.personName())
// what the last start was told to say (a backup put back, data brought in)
const note = takeRestartNote(tenant)
if (note)
  world.line({ actor: { kind: 'person', id: user.id }, kind: 'data', words: note, user: user.id })
// what was learned at first start goes back in the file, so the next start finds it there
if (!install.tenant || !install.owner)
  writeInstall(home, { tenant: basename(tenant), owner: user.name })
// what the core is still setting up once it listens: the window says so meanwhile
const kitsNow = { now: null as string | null }
// The secret store: the Mac's Keychain through Alpha's helper (named in alpha.yaml, or built in
// development); the helper and uv are handed on to the packages that read them.
const { store: secrets, helper } = platform.secrets(install.helper)
if (helper) process.env.ALPHA_HELPER_APP = helper
if (install.uv) process.env.ALPHA_UV = install.uv
// The connectors: the standard set the release ships, then every folder under Alpha's own
// connectors/ (pnpm connector add); a folder that does not load is said on Home and left out.
const connectorsDir = join(home, 'connectors')
// what an install trusts: Kenil's signature, or everything with developer: true in alpha.yaml
const trust = (): Trust => ({ developer: readInstall(home).developer })
const standard = await loadSet(STANDARD_DIR)
const added = await loadSet(
  connectorsDir,
  standard.connectors.map((c) => c.manifest.name),
  trust(),
)
// the browser is made on first use (below): a site read as the person is read with it
const connectors = new ConnectorService(world, {
  secrets,
  browser: () => browserEngine(),
  // on a server, nothing that reads this computer's own apps or folders: there are none to read;
  // one that runs on a person's computer is lent from there (the Bridge)
  known: [...standard.connectors, ...added.connectors].filter(
    (c) =>
      // one that comes with a plugin, only where that plugin is on (rules P1)
      (!c.manifest.plugin || install.plugins.includes(c.manifest.plugin)) &&
      // a PC's Linux reads the PC's own things through the Bridge, as a server does
      (!['linux', 'pc'].includes(platform.name) ||
        (c.manifest.runs ?? 'server') !== 'server' ||
        !['system', 'path', 'browser'].includes(c.manifest.auth)),
  ),
  server: platform.name === 'linux' || platform.name === 'pc',
  // signing in as the person: the provider sends them back to this core
  signIn: new SignIn(world, {
    secrets,
    back: () => `${install.publicAddress ?? `http://localhost:${port}`}${BACK}`,
  }),
})
// A person's computers (the Bridge): what one lends becomes a connection that runs there.
bridges.use(
  world,
  handsFor(
    connectors,
    world,
    () => started?.events.emit('event', { type: 'lines', user: user.id }),
    () => browserEngine(),
  ),
)
for (const f of [...standard.failed, ...added.failed]) {
  const words = `The connector in ${f.folder} did not load: ${f.why}.`
  console.error(`${words} (${f.detail})`)
  world.line({
    actor: { kind: 'system' },
    kind: 'connector_load',
    words,
    data: { folder: f.folder, detail: f.detail },
  })
}
// How this install reaches Claude: the person's subscription, or a key kept in the Keychain.
const route = new ModelRoute(world, secrets, home)
await route.load()
// The model: Claude Code through the Agent SDK, on the person's subscription or with the key; the
// route chosen in Settings says which.
const claudeCode = new ClaudeCodeProvider({ route, askDir: world.paths.dir })
const providers = [
  {
    route: 'subscription' as const,
    title: 'Claude Code on your subscription',
    provider: claudeCode,
  },
  { route: 'key' as const, title: 'Claude Code with an API key', provider: claudeCode },
]
const ask: Ask = (prompt, schema) =>
  claudeCode.ask(config.reading(), prompt, schema, config.models().asks.reading)
// The browser starts on first use: its own copy is set up in Alpha's folder then.
let browser: BrowserEngine | null = null
const browserEngine = () => {
  if (!browser) {
    const limits = config.limits()
    browser = new BrowserEngine({
      browsers: join(home, 'browsers'),
      profiles: join(home, 'browser-profiles'),
      pace: { minMs: limits.browser_pace_min_ms, maxMs: limits.browser_pace_max_ms },
      tabIdleMs: limits.browse_tab_idle_minutes * 60_000,
      settleMs: limits.browse_settle_ms,
    })
    // a site signed in to on a person's own computer is worked on there (the Bridge)
    browser.useComputers(computerSites(world))
  }
  return browser
}
// The runner ends the runs a crashed core left running as it is made, and tells the window; the
// engine is made after it, so until then there is no window to tell (a start with orphans
// crashed on this).
let started: Engine | null = null
const runner = new AutomationRunner(world, browserEngine, {
  owner: user.id,
  ask,
  judge: (prompt, schema) =>
    claudeCode.ask(config.judging(), prompt, schema, config.models().asks.judging),
  judgeLines: (prompt, schema) =>
    claudeCode.ask(config.judgingLines(), prompt, schema, config.models().asks.judging),
  notify: () => started?.events.emit('event', { type: 'lines', user: user.id }),
})
// Files that come by mail, proposed for filing on a card each.
const intake = new Intake(
  world,
  {
    sources: () => fileSources(connectors, world),
    fetch: (c, item) => fetchFiles(connectors, world, c, item),
  },
  ask,
  user,
)
// Automations' drafts, sent from the person's own mail on their yes.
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
// a kit's script reads through the connections of a connector its kit names (reads only)
runner.connections = {
  list: (connector) =>
    world.connections
      .list()
      .filter((k) => k.connector.toLowerCase() === connector.toLowerCase())
      .map((k) => ({ id: k.id, account: k.account, state: k.state, lastReadAt: k.lastSyncAt })),
  read: (id, read, input, asker) => connectors.readThrough(id, read, input, asker),
}
// Alpha's plugins: only those alpha.yaml's plugins line names, each with its host (rules P1); one
// that does not load is said and left out
const { plugins, problems: pluginProblems } = await switchOn(install.plugins, {
  world,
  user,
  home,
  region: () => platform.region(),
  ask: (system, prompt, schema) =>
    claudeCode.ask(system, prompt, schema, config.models().asks.plugins),
  connectors,
})
for (const p of pluginProblems) console.error(p)
const engine = new Engine(world, {
  connectors,
  route,
  provider: claudeCode,
  providers,
  starts: () => plugins.startBlocks(),
  hands: {
    browser: browserEngine,
    runner,
    browsers: join(home, 'browsers'),
    intake,
    drafts,
    plugins: (agent, here) => plugins.toolsFor(agent, here),
  },
})
started = engine
plugins.engine = engine
// when Alpha's Mac app last asked for notices
const shell = { seen: 0 }
const scheduler = new Scheduler(
  world,
  [
    { name: 'Reading your connections', run: (now) => connectors.syncDue(now) },
    {
      name: 'Filing what comes by mail',
      run: async () => {
        if (await intake.due()) engine.events.emit('event', { type: 'lines', user: user.id })
      },
    },
    // automations in their own lane: the tick goes on while they run
    { name: 'Starting what is scheduled', run: async (now) => runner.startDue(now) },
    // tasks' reminders as they come due (a Mac notification and a line on Home), and repeats made
    {
      name: 'Reminders and repeating tasks',
      run: async (now) => {
        let said = false
        world.tasks.tick(now, { actor: { kind: 'system' }, user: user.id }, (t) => {
          said = true
          // Alpha's Mac app shows it when it is running (it asked for notices lately); else the
          // computer's own notifications do
          if (Date.now() - shell.seen < 30_000) return
          platform.notify('Reminder', t.title)
        })
        if (said) engine.events.emit('event', { type: 'lines', user: user.id })
        engine.tasks.due()
      },
    },
    // a module changed outside a chat has its checks run again; one that broke a check says so
    // on Home (rules D21)
    {
      name: 'Checking changed modules',
      run: async () => {
        if (await checkChanged(world, user.id))
          engine.events.emit('event', { type: 'lines', user: user.id })
      },
    },
    // removed rows kept past keep_removed_days deleted for good
    {
      name: 'Clearing old deleted rows',
      run: async () => void expire(world.records, config.limits().keep_removed_days),
    },
    // read lines older than journal_fold_days folded into a checkpoint a day
    {
      name: 'Folding old journal lines',
      run: async () => {
        const done = fold(world.db, config.limits().journal_fold_days, {
          actor: { kind: 'system' },
        })
        if (done.folded) console.log(`Folded ${done.folded} read lines of the journal.`)
      },
    },
    // the world backed up once a day, the last 7 days and 4 weeks kept
    backupJob(world, () => readInstall(home).backupsCopy),
  ],
  { owner: user.id, notify: () => engine.events.emit('event', { type: 'lines', user: user.id }) },
)
scheduler.start()
engine.resumeAsks()
engine.tasks.resume()
// A change runs the automations waiting on it soon after, not at the next minute's tick.
let kick: ReturnType<typeof setTimeout> | null = null
engine.events.on('event', (e: { type: string }) => {
  if (e.type !== 'lines' || kick) return
  kick = setTimeout(() => {
    kick = null
    void runner.runDue().catch((err) => runner.failedDue(err))
  }, 1500)
  kick.unref()
})
// The built window is served by the core itself; in development Vite serves it on the next port.
const windowDir = join(import.meta.dirname, '..', '..', 'window', 'dist')
const served = process.env.ALPHA_DEV_WINDOW !== '1' && existsSync(join(windowDir, 'index.html'))
// What this Mac still needs; the installed app's login item starts the readers' downloads.
const setup = new Setup(home, world, route, connectors, install, platform)
if (install.prepareReaders) setup.prepare()
setup.holdAwake()
const app = buildServer({
  shell,
  kits: kitsNow,
  engine,
  user,
  token,
  ...(install.signIn ? { signIn: { days: install.sessionDays } } : {}),
  publicAddress: install.publicAddress,
  setup,
  ports: [port, windowPort],
  browsers: join(home, 'browsers'),
  connectorsDir,
  platform,
  data: {
    home,
    install: () => readInstall(home),
    secrets,
    // the world closed, the change applied, the process gone: the login item starts it again
    // (an unsuccessful exit, as its plist asks); a development run is started again by hand
    restart: async (words, apply) => {
      console.log(`${words} Restarting.`)
      scheduler.stop()
      engine.rerouted()
      world.close()
      try {
        await apply()
      } catch (err) {
        console.error(`That did not go through: ${err instanceof Error ? err.message : err}`)
      }
      setTimeout(restartSelf, 300)
    },
  },
  failedConnectors: [...standard.failed, ...added.failed],
  plugins: plugins.routes,
  pluginsOn: plugins.on(),
  chapters: plugins.chapters,
  claudeAnswers: (given) => answersWith(world.paths.dir, given),
  bridgeDir: join(home, 'bridge'),
  ...(served ? { windowDir } : {}),
})
try {
  await app.listen({ host: '127.0.0.1', port })
  // the kits go in once the core answers, not before (a first start on a slow Mac took minutes):
  // kit packs dropped in kits/inbox (the install puts a client's there), then Alpha's own modules
  // (Network), installed or brought up to date at every start
  void (async () => {
    const ctx = { actor: { kind: 'system' as const }, user: user.id }
    kitsNow.now = 'your kits'
    engine.events.emit('event', { type: 'lines', user: user.id })
    try {
      for (const said of await installInbox(world, join(home, 'kits'), ctx, trust()))
        console.log(said)
      kitsNow.now = "Alpha's own modules"
      for (const said of await keepDefaults(world, ctx)) console.log(said)
      for (const said of await keepAlphaAgents(world, ctx)) console.log(said)
      for (const said of await plugins.keepKits(ctx)) console.log(said)
      // a signed kit's files as they were signed (rules M3)
      for (const said of checkSigned(world, user.id)) console.log(said)
      // every module's tabs on rows, as their module.yaml lists them (kit API 6); a make the core
      // stopped under says it did not finish
      for (const said of syncAllTabs(world)) console.log(said)
      syncTabNeeds(world)
      endStaleMakes(world.db)
    } catch (err) {
      console.error(
        `Setting up the kits did not finish: ${err instanceof Error ? err.message : err}`,
      )
    }
    kitsNow.now = null
    engine.events.emit('event', { type: 'lines', user: user.id })
  })()
} catch (err) {
  console.error(
    (err as { code?: string }).code === 'EADDRINUSE'
      ? `Port ${port} on this Mac is taken by another program, so Alpha cannot start there. Quit that program, or start Alpha with ALPHA_PORT set to another port.`
      : `Alpha could not listen on port ${port}: ${err instanceof Error ? err.message : String(err)}`,
  )
  process.exit(1)
}
console.log(`Alpha's core is listening on 127.0.0.1:${port}, data in ${home}`)
const opensAt = `${install.publicAddress ?? `http://127.0.0.1:${served ? port : windowPort}`}/`
if (install.signIn) {
  // until the owner has a password, each start prints a new one-time link to set it
  const link = world.accounts.ownerLink(user)
  if (link) console.log(`Set the owner's password: ${opensAt}?link=${encodeURIComponent(link)}`)
  else console.log(`Open Alpha: ${opensAt}`)
} else console.log(`Open Alpha: ${opensAt}?t=${token}`)

const shutdown = async () => {
  scheduler.stop()
  engine.close()
  await browser?.close()
  await app.close()
  world.close()
  process.exit(0)
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
