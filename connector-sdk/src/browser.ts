// The human-pace browser engine: pages read the way a person would see them, at a
// person's pace, one profile per site. It stops at any login wall, CAPTCHA or rate-limit page and
// says so; it never tries to get around one, and it reads only what a site's robots rules allow,
// except a site read as the person: one they signed in to themselves, in its own
// Chrome profile, through a connection they made, read as they would read it. Robots rules are
// for crawlers; every check page still stops it.
// Readers (skills) call it through the core, so pacing and health come from here and a reader
// writes only its extraction.
import { execFile, execFileSync, spawn } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { type BrowserContext, chromium, type Page } from 'playwright'
import { getDomain } from 'tldts'
import { Problem } from './connector.ts'
import { atSignIn, LiveBrowser, LiveTab } from './live.ts'

export interface Pace {
  minMs: number // the least time between two pages of one site
  maxMs: number
}

export interface Snapshot {
  url: string
  status: number
  title: string
  text: string
  links: { text: string; href: string }[]
  html: string
}

// A declarative reader: the list's items, each field by a CSS selector (and an attribute, else
// its text), the next page's link, and where the listing's own id comes from.
export interface ExtractSpec {
  list: string
  fields: Record<string, { css: string; attr?: string }>
  next?: string // the next page's link, or a button the reader clicks to turn the page
  id?: { field: string; pattern?: string } // the id is in this field (a link, say), matched by pattern
  // a listing whose own address shows only once it is clicked (an app's list): the reader clicks
  // it (or `css` inside it), keeps the address it lands on as `field`, and comes back to the list
  open?: { field: string; css?: string }
  known?: string[] // ids of listings already known, which need not be opened again
  pages?: number // read at most this many pages (a preview reads one)
  // a site that lists its sold listings after the open ones: a page where every listing's field is
  // one of these words is the last one read
  stop?: { field: string; words: string[] }
}

export interface Extracted {
  url: string
  pages: number
  items: (Record<string, string> & { _id?: string; _url?: string })[]
}

const FRICTION =
  /captcha|verify (that )?you are (a )?human|are you a robot|unusual traffic|access denied|request blocked|too many requests|cf-chl|attention required/i

// A page a site sends a signed-in person to when it doubts them, or when they are no longer signed
// in, told by its address: its words differ by site and language (LinkedIn's /checkpoint/).
function refuseTurnedAway(asked: string, at: string): void {
  const path = (u: string) => (URL.canParse(u) ? new URL(u).pathname : '')
  if (/\/(?:checkpoint|challenge)\b/i.test(path(at)) && path(at) !== path(asked))
    throw new Problem(
      `${hostOf(asked)} asked whether a person is reading (a check page); Alpha stopped there.`,
      'blocked',
    )
  if (/\/authwall\b/i.test(path(at)))
    throw new Problem(`${hostOf(asked)} wants you to sign in before it shows this page.`, 'sign_in')
}

// A site: an address's registrable name (google.com for drive.google.com and docs.google.com, by the
// public suffix list), or the host itself where there is none (an address on this machine).
export function siteOf(host: string): string {
  const name = host.split(':')[0] as string
  return getDomain(name, { allowPrivateDomains: true }) ?? host
}

// An address that signs in for another site (Sign in with Google), by what it is asked to hand back.
const SIGNS_IN_FOR = /[?&](?:client_id|redirect_uri|SAMLRequest)=/i

// Whose profiles a browser opens: a person's (their id), the firm's, or nobody's for reading the
// open web.
export const PUBLIC = 'public'
export const FIRM = 'firm'

function hostOf(url: string): string {
  try {
    return new URL(url).host.toLowerCase()
  } catch {
    throw new Problem(`That is not a link: ${url}`)
  }
}

// Where Playwright's own browser is kept: Alpha's folder, not the Mac's caches. Reading needs only
// the headless shell (about 200 MB).
export async function ensureBrowser(browsersDir: string): Promise<void> {
  const name = 'chromium-headless-shell'
  const marker = join(browsersDir, `.${name}-ready`)
  if (existsSync(marker)) return
  mkdirSync(browsersDir, { recursive: true })
  const cli = join(
    createRequire(import.meta.url).resolve('playwright/package.json'),
    '..',
    'cli.js',
  )
  await new Promise<void>((resolve, reject) =>
    execFile(
      process.execPath,
      [cli, 'install', name],
      { env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: browsersDir } },
      (err) =>
        err
          ? reject(new Problem(`The browser Alpha reads with could not be set up: ${err.message}`))
          : resolve(),
    ),
  )
  writeFileSync(marker, name)
}

// The browser's own program inside Alpha's folder, found by name: Playwright reads its folder
// only when it is first loaded, so the path is given each time instead.
export function browserPath(browsersDir: string): string {
  const prefix = 'chromium_headless_shell-'
  const program = /^chrome-headless-shell(\.exe)?$/
  const found: string[] = []
  const walk = (dir: string, depth: number) => {
    if (depth > 6 || !existsSync(dir)) return
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name)
      if (e.isFile() && program.test(e.name)) found.push(p)
      else if (e.isDirectory() && !e.name.endsWith('.framework')) walk(p, depth + 1)
    }
  }
  for (const d of existsSync(browsersDir) ? readdirSync(browsersDir) : [])
    if (d.startsWith(prefix)) walk(join(browsersDir, d), 0)
  const path = found.sort().at(-1)
  if (!path) throw new Problem('The browser Alpha reads with is not set up yet.')
  return path
}

// A page of Alpha's own drawn with no window to show it in (a module's page printed to a PDF, or
// looked at as a picture): the headless browser with the network shut, `ask` answering the page's
// questions for data, and the page saying when it has drawn itself (`window.alphaReady`).
export async function renderPage(
  browsersDir: string,
  html: string,
  opts: {
    ask: (question: string) => Promise<string>
    as: 'pdf' | 'png' | 'text' // text: the words it drew, for a journey to check
    landscape?: boolean // a wide page (a table of many weeks) prints across the paper
  },
): Promise<Buffer> {
  await ensureBrowser(browsersDir)
  const browser = await chromium.launch({
    headless: true,
    executablePath: browserPath(browsersDir),
  })
  try {
    // laid out at the width it prints at: A4 less its margins, at 96 dots an inch
    const context = await browser.newContext({
      viewport: { width: opts.landscape ? 1032 : 703, height: 900 },
      offline: true,
    })
    const page = await context.newPage()
    await page.exposeFunction('alphaAsk', opts.ask)
    await page.setContent(html, { waitUntil: 'load' })
    await page.waitForFunction(
      () => (window as { alphaReady?: boolean }).alphaReady === true,
      null,
      {
        timeout: 30_000,
      },
    )
    if (opts.as === 'text') return Buffer.from(await page.locator('body').innerText())
    return opts.as === 'pdf'
      ? await page.pdf({
          format: 'A4',
          landscape: opts.landscape ?? false,
          printBackground: true,
          margin: { top: '14mm', bottom: '14mm', left: '12mm', right: '12mm' },
        })
      : await page.screenshot({ fullPage: true })
  } finally {
    await browser.close()
  }
}

// The person's own Google Chrome. A site they sign in to opens there, with nothing driving it, so
// sites that turn automated browsers away from their sign-in (Google's, say) let them in; that
// site is read with Chrome afterwards, on the same profile, since only Chrome can open what Chrome
// saved there.
export function chromePath(): string | null {
  const app = join('Google Chrome.app', 'Contents', 'MacOS', 'Google Chrome')
  return [join('/Applications', app), join(homedir(), 'Applications', app)].find(existsSync) ?? null
}
const SIGNED_IN = '.signed-in-with-chrome'
const SIGNED_IN_LIVE = '.signed-in-live' // in a live picture of this browser, on a server
// signed in to on the person's own computer, through the Bridge: the file holds that computer's
// id and the site's own name, and the profile itself is there, never here
const ON_COMPUTER = '.on-computer'
const onComputerIn = (dir: string): { computer: string; site: string | null } | null => {
  const f = join(dir, ON_COMPUTER)
  if (!existsSync(f)) return null
  const [computer, site] = readFileSync(f, 'utf8').trim().split('\n')
  return computer ? { computer, site: site || null } : null
}
// beside a person's profiles: their sign-ins here that ended without them in, and the sites moved
// to their computer because of it
const MOVES = '.moves.json'

// A site signed in to on a person's computer (the Bridge), as the core reaches it: whether the
// computer is there, its name, a context in that site's profile there, and signing out there.
export interface OnComputer {
  away(computer: string, site: string): string | null // why it can't be reached now, in words
  context(computer: string, site: string): Promise<BrowserContext>
  signOut(computer: string, site: string): void
}

// Chrome on a person's computer, its DevTools carried to this address (the core's relay): the
// profile's own context, and closing it ends that Chrome.
export async function connectOver(endpoint: string, timeoutMs = 30_000): Promise<BrowserContext> {
  const browser = await chromium.connectOverCDP(endpoint, { timeout: timeoutMs })
  const context = browser.contexts()[0] ?? (await browser.newContext())
  context.close = async () => {
    await browser.close().catch(() => undefined)
  }
  return context
}

// What a site's robots rules say about a path, for every reader (User-agent *), as RFC 9309 reads
// them: a group is one or more User-agent lines and the rules after them; a rule matches from the
// path's start, `*` standing for anything and a closing `$` for the end; the longest matching rule
// wins, and Allow wins a tie.
export function robotsAllow(robots: string, path: string): boolean {
  const disallow: string[] = []
  const allow: string[] = []
  let automations: string[] = []
  let inRules = false
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim()
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line)
    if (!m) continue
    const key = (m[1] as string).toLowerCase()
    const value = (m[2] as string).trim()
    if (key === 'user-agent') {
      // a User-agent line after rules starts the next group
      if (inRules) automations = []
      inRules = false
      automations.push(value)
    } else if (key !== 'sitemap') {
      inRules = true
      if (!value || !automations.includes('*')) continue
      if (key === 'disallow') disallow.push(value)
      else if (key === 'allow') allow.push(value)
    }
  }
  const matches = (rule: string) => {
    const end = rule.endsWith('$')
    const body = (end ? rule.slice(0, -1) : rule)
      .split('*')
      .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
      .join('.*')
    return new RegExp(`^${body}${end ? '$' : ''}`).test(path)
  }
  const longest = (rules: string[]) => Math.max(-1, ...rules.filter(matches).map((r) => r.length))
  return longest(allow) >= longest(disallow)
}

// Whether Google Chrome itself is running on this Mac (its windows, not Alpha's reading).
function chromeRunning(): boolean {
  try {
    execFileSync('/usr/bin/pgrep', ['-xq', 'Google Chrome'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

// A list read as it is scrolled (scrollLinks), and what it gave.
export interface ScrollSpec {
  pattern: string // what a link's path must match
  known?: string[]
  asPerson?: boolean
  rounds?: number
  // a list whose items are no links: each element whose attribute matches, the pattern's first
  // group its own id, given as its href. Where the page has any, its links are not the list
  cards?: { attribute: string; pattern: string }
}
export interface Scrolled {
  url: string
  rounds: number
  ended: 'end' | 'known' | 'rounds'
  links: { href: string; text: string; card: string }[]
  words?: string // what the page says, so its reader can tell whether it read all there was
}

// The most words a card in a list holds, in characters: past it, it is the page around the list.
const CARD_MOST = 1500

export class BrowserEngine {
  private who = PUBLIC // whose profiles this view opens (as)
  private profiles: string
  private pace: Pace
  private contexts = new Map<string, BrowserContext>()
  private tabs = new Map<string, Page>() // each piece of work's own tab, by person and work
  // the site whose profile a tab is in: a page that goes on to another site is still in the first's
  private profiled = new WeakMap<Page, string>()
  private used = new Map<string, number>() // when each was last worked in: an idle one closes
  private watchers = new Map<string, Set<LiveTab>>() // the live pictures of a work's tab
  // the tabs the person has taken over: since when, and whether the agent's step waited on it
  private held = new Map<string, { since: number; waited: boolean }>()
  private tabIdleMs: number
  private settleMs: number
  private lastLoad = new Map<string, number>()
  private robots = new Map<string, string>()
  private sleep: (ms: number) => Promise<void>
  private only: string[] | null

  private browsers: string
  private computers: OnComputer | null = null

  constructor(options: {
    browsers: string
    profiles: string
    pace: Pace
    sleep?: (ms: number) => Promise<void>
    only?: string[] // the only hosts it may read (a journey's made-up sites on this Mac)
    tabIdleMs?: number // a work's tab nobody worked in for this long closes
    settleMs?: number // the longest a step waits for its page to come to rest
    silentMs?: number // the longest a read waits for a page that says nothing
  }) {
    this.settleMs = options.settleMs ?? 8_000
    this.silentMs = options.silentMs ?? 120_000
    this.tabIdleMs = options.tabIdleMs ?? 30 * 60_000
    this.browsers = options.browsers
    this.profiles = options.profiles
    this.pace = options.pace
    this.sleep = options.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)))
    this.only = options.only ?? null
    // the one-folder-per-address profiles of before: each person signs in again
    if (existsSync(this.profiles))
      for (const d of readdirSync(this.profiles))
        if (d.includes('.')) rmSync(join(this.profiles, d), { recursive: true, force: true })
  }

  // The same browser as one person, or the firm: only their profiles, one per site. Pages, pace and
  // robots rules stay shared, so a site sees one reader at a person's pace.
  as(who: string): BrowserEngine {
    const view = Object.create(this) as BrowserEngine
    view.who = who.replace(/[^a-z0-9_-]/gi, '_') || PUBLIC
    return view
  }

  // How the core reaches a person's computers, once it has the Bridge.
  useComputers(computers: OnComputer): void {
    this.computers = computers
  }

  // One profile per person and site: what a person signs in to stays theirs, for that site. One
  // signed in to on their own computer is driven there, through the Bridge.
  private async context(host: string): Promise<BrowserContext> {
    const key = `${this.who}/${siteOf(host)}`
    const pc = this.computerOf(host)
    // a site on a computer: whether the computer is there is asked at every step, so a step just
    // after it went says so, rather than meeting the pages it took with it before they report closed
    const there = pc ? this.computers : undefined
    if (pc) {
      const away = there
        ? there.away(pc, siteOf(host))
        : `${siteOf(host)} is signed in to on your computer, and this Alpha cannot reach it.`
      if (away || !there) {
        this.contexts.delete(key)
        throw new Problem(away ?? '', 'away')
      }
    }
    let c = this.contexts.get(key)
    if (!c) {
      const dir = this.profileOf(host)
      if (pc && there) c = await there.context(pc, siteOf(host))
      else mkdirSync(dir, { recursive: true })
      if (c) {
        // the computer went: its pages went with it, and the next step opens them again
        const made = c
        made.on('close', () => {
          if (this.contexts.get(key) === made) this.contexts.delete(key)
          for (const [k, p] of this.tabs) if (p.context() === made) this.tabs.delete(k)
        })
      } else if (existsSync(join(dir, SIGNED_IN))) {
        if (!chromePath())
          throw new Problem(
            `${host} was signed in to in Google Chrome, which is not on this Mac any more.`,
            'sign_in',
          )
        // Chrome keeps its saved sign-ins locked with the Mac's keychain; Playwright's stand-in
        // keychain would leave them unreadable
        const launch = () =>
          chromium.launchPersistentContext(dir, {
            channel: 'chrome',
            headless: true,
            ignoreDefaultArgs: ['--use-mock-keychain', '--password-store=basic'],
          })
        try {
          c = await launch()
        } catch (err) {
          // the profile is held: by the Chrome window the person signed in with and left open,
          // or by a lock an earlier Chrome left behind when it was stopped short
          if (!/ProcessSingleton|SingletonLock/.test(String(err))) throw err
          if (chromeRunning())
            throw new Problem(
              `Google Chrome is open with ${host}'s sign-in. Quit Chrome (⌘Q); Alpha reads ${host} on its next run.`,
              'blocked',
            )
          for (const f of ['SingletonLock', 'SingletonSocket', 'SingletonCookie'])
            rmSync(join(dir, f), { force: true })
          c = await launch()
        }
      } else {
        await ensureBrowser(this.browsers)
        c = await chromium.launchPersistentContext(dir, {
          headless: true,
          executablePath: browserPath(this.browsers),
          // the language of this machine, not one a site guesses from where the server is
          locale: Intl.DateTimeFormat().resolvedOptions().locale,
        })
      }
      this.contexts.set(key, c)
    }
    return c
  }

  private profileOf(host: string): string {
    return join(this.profiles, this.who, siteOf(host).replace(/[^a-z0-9.-]/gi, '_'))
  }

  // The computer of this person's a site is signed in to on, if it is one.
  computerOf(host: string): string | null {
    return onComputerIn(this.profileOf(host))?.computer ?? null
  }

  // A sign-in on this browser that ended without the person in: how many times now, for the site.
  // Kept beside the person's profiles, with the sites moved to their computer.
  private movesOf(): { tries: Record<string, number>; moved: string[] } {
    const f = join(this.profiles, this.who, MOVES)
    try {
      return JSON.parse(readFileSync(f, 'utf8'))
    } catch {
      return { tries: {}, moved: [] }
    }
  }

  private keepMoves(m: { tries: Record<string, number>; moved: string[] }): void {
    mkdirSync(join(this.profiles, this.who), { recursive: true })
    writeFileSync(join(this.profiles, this.who, MOVES), JSON.stringify(m))
  }

  signInFailed(site: string): number {
    const m = this.movesOf()
    m.tries[site] = (m.tries[site] ?? 0) + 1
    this.keepMoves(m)
    return m.tries[site]
  }

  // A site this person signs in to on their own computer from now on.
  moveToComputer(site: string): void {
    const m = this.movesOf()
    if (!m.moved.includes(site)) m.moved.push(site)
    delete m.tries[site]
    this.keepMoves(m)
  }

  moved(site: string): boolean {
    return this.movesOf().moved.includes(site)
  }

  // Signed in to on a computer of the person's (the Bridge said so): the site's profile is there.
  markOnComputer(site: string, computer: string): void {
    const dir = this.profileOf(site)
    rmSync(dir, { recursive: true, force: true })
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, ON_COMPUTER), `${computer}\n${siteOf(site)}`)
  }

  // No longer signed in to there (signed out, or the computer stopped lending it).
  async offComputer(site: string, computer: string): Promise<void> {
    if (this.computerOf(site) !== computer) return
    const key = `${this.who}/${siteOf(site)}`
    await this.contexts
      .get(key)
      ?.close()
      .catch(() => undefined)
    this.contexts.delete(key)
    rmSync(this.profileOf(site), { recursive: true, force: true })
  }

  // A piece of work's own tab in this person's profile for a site (the browse tool): opened at the
  // address given, else the page it is on. A page loads at a person's pace, keeps a site's robots
  // rules where nobody is signed in, waits out a check page that clears by itself, and stops at a
  // sign-in the person has not made.
  async tab(work: string, url?: string): Promise<Page> {
    const key = `${this.who}/${work}`
    // work that ended left its tab: one nobody worked in for a while closes. Never one the person
    // is watching or has in hand: their time on it counts, and it starts again when they let go.
    const now = Date.now()
    for (const [k, at] of this.used)
      if (k !== key && now - at > this.tabIdleMs && !this.inUse(k)) {
        this.used.delete(k)
        void this.tabs
          .get(k)
          ?.close()
          .catch(() => undefined)
        this.tabs.delete(k)
      }
    this.used.set(key, now)
    let page = this.tabs.get(key)
    if (!url) {
      if (!page || page.isClosed())
        throw new Problem(
          'No page is open in this work: open one first (each request has a tab of its own).',
        )
      return page
    }
    const host = hostOf(url)
    if (this.only && !this.only.includes(new URL(url).hostname))
      throw new Problem(`${host} is not one of the sites this browser may read.`)
    if (!page || page.isClosed() || this.profiled.get(page) !== siteOf(host)) {
      await page?.close().catch(() => undefined)
      page = await (await this.context(host)).newPage()
      this.profiled.set(page, siteOf(host))
      this.tabs.set(key, page)
    }
    const signed = this.signedIn(url)
    if (!signed) await this.allowed(page, url)
    await this.waitTurn(host)
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await this.settle(page, host)
    // an address may go on to another site (notion.so to notion.com): that one's sign-in is in its
    // own profile, maybe on the person's computer, so it is opened there by its own address, never
    // worked on here as nobody. Another site's sign-in page standing in for this one's is this one's.
    const at = page.url()
    const went =
      at.startsWith('http') && siteOf(hostOf(at)) !== siteOf(host) && !SIGNS_IN_FOR.test(at)
    if (went && this.signedIn(at))
      throw new Problem(
        `${host} goes on to ${hostOf(at)}, where the person is signed in already: open ${at} itself, to work on it as them.`,
      )
    if (!signed && (await atSignIn(page)))
      throw new Problem(
        `${went ? hostOf(at) : host} wants you to sign in before Alpha works on it as you.`,
        'sign_in',
        { at: went ? at : url },
      )
    return page
  }

  // A page that has come to rest: its network went idle, or its elements counted a few times a
  // moment apart came out the same. An app that keeps a line open to its server (Drive) never goes
  // idle, so idle alone is not waited for; a page still changing is given up on after settleMs.
  private async quiet(page: Page): Promise<void> {
    const cap = this.settleMs
    await page.waitForLoadState('domcontentloaded', { timeout: cap }).catch(() => undefined)
    let done = false
    const idle = page
      .waitForLoadState('networkidle', { timeout: cap })
      .then(() => true)
      .catch(() => false)
    const still = (async () => {
      const count = () => page.evaluate(() => document.querySelectorAll('*').length).catch(() => -1)
      const until = Date.now() + cap
      let last = await count()
      for (let same = 0; !done && Date.now() < until; ) {
        await new Promise((r) => setTimeout(r, 300))
        const now = await count()
        same = now === last && now > 0 ? same + 1 : 0
        last = now
        if (same >= 3) return true
      }
      return false
    })()
    await Promise.race([idle.then((ok) => ok || still), still])
    done = true
  }

  // A page after a step: loaded, and past a check page that clears by itself in a real browser,
  // tried again twice; one that does not clear needs a person.
  async settle(page: Page, host: string): Promise<void> {
    for (let tries = 0; ; tries++) {
      await this.quiet(page)
      const text = await page
        .locator('body')
        .innerText()
        .catch(() => '')
      if (!FRICTION.test(`${await page.title().catch(() => '')} ${text.slice(0, 3000)}`)) return
      if (tries >= 2)
        throw new Problem(
          `${host} asks whether a person is there, and it did not clear by itself: it waits for you.`,
          'blocked',
        )
      await this.sleep(8_000)
      await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => undefined)
    }
  }

  // An address read as the person without opening it as a page: a site's own text export or data
  // link (a Doc as plain text). Text comes back, to the limit given; a file of another kind is
  // named, not kept. It keeps the site's pace, and its robots rules where nobody is signed in.
  async read(url: string, limit: number): Promise<{ type: string; text: string; more: number }> {
    const host = hostOf(url)
    if (this.only && !this.only.includes(new URL(url).hostname))
      throw new Problem(`${host} is not one of the sites this browser may read.`)
    const context = await this.context(host)
    const signed = this.signedIn(url)
    if (!signed) {
      const page = await context.newPage()
      try {
        await this.allowed(page, url)
      } finally {
        await page.close().catch(() => undefined)
      }
    }
    await this.waitTurn(host)
    const res = await context.request.get(url, { timeout: 30_000 })
    const type = (res.headers()['content-type'] ?? '').split(';')[0]?.trim() ?? ''
    if (!res.ok()) throw new Problem(`${host} answered ${res.status()} for that address.`)
    if (!signed && /\/(?:signin|login|ServiceLogin)/i.test(res.url()))
      throw new Problem(`${host} wants you to sign in before Alpha works on it as you.`, 'sign_in')
    if (!/^text\/|json|xml|csv/.test(type)) {
      const size = Number(res.headers()['content-length'] ?? 0)
      throw new Problem(
        `That address gives a file (${type || 'of no stated kind'}${size ? `, ${Math.round(size / 1024)} KB` : ''}), not text: files from a site are not kept yet.`,
      )
    }
    const text = await res.text()
    return { type, text: text.slice(0, limit), more: Math.max(0, text.length - limit) }
  }

  // A click that opened a new tab (a file opened from a list): the work goes on there, in one tab.
  async follow(work: string, page: Page): Promise<Page> {
    const key = `${this.who}/${work}`
    const old = this.tabs.get(key)
    this.tabs.set(key, page)
    // it opened in the same profile
    const site = old && this.profiled.get(old)
    if (site) this.profiled.set(page, site)
    // whoever watches the work goes with it
    for (const w of this.watchers.get(key) ?? []) await w.show(page).catch(() => undefined)
    if (old && old !== page) await old.close().catch(() => undefined)
    await page.waitForLoadState('domcontentloaded').catch(() => undefined)
    if (this.only && !this.only.includes(new URL(page.url()).hostname)) {
      await this.closeTab(work)
      throw new Problem(`${hostOf(page.url())} is not one of the sites this browser may read.`)
    }
    return page
  }

  async closeTab(work: string): Promise<void> {
    const key = `${this.who}/${work}`
    await this.tabs
      .get(key)
      ?.close()
      .catch(() => undefined)
    this.tabs.delete(key)
    this.used.delete(key)
    this.held.delete(key)
  }

  // This person's open work tabs, the one worked in last first: what there is to watch.
  openTabs(): { work: string; url: string; held: boolean }[] {
    const mine = `${this.who}/`
    return [...this.tabs.entries()]
      .filter(([k, p]) => k.startsWith(mine) && !p.isClosed())
      .sort(([a], [b]) => (this.used.get(b) ?? 0) - (this.used.get(a) ?? 0))
      .map(([k, p]) => ({ work: k.slice(mine.length), url: p.url(), held: this.held.has(k) }))
  }

  // A work's tab as a live picture, for the person it works as. Watching sends the page nothing.
  watch(work: string): LiveTab {
    const key = `${this.who}/${work}`
    const page = this.tabs.get(key)
    if (!page || page.isClosed()) throw new Problem('That page is not open any more.')
    const live = new LiveTab(page)
    const set = this.watchers.get(key) ?? new Set<LiveTab>()
    this.watchers.set(key, set.add(live))
    return live
  }

  async unwatch(work: string, live: LiveTab): Promise<void> {
    const key = `${this.who}/${work}`
    this.watchers.get(key)?.delete(live)
    if (this.used.has(key)) this.used.set(key, Date.now())
    await live.close()
  }

  // Watched or in the person's hands: a page in use, whoever worked in it last.
  private inUse(key: string): boolean {
    return this.held.has(key) || (this.watchers.get(key)?.size ?? 0) > 0
  }

  // The person takes a work's page: the agent's steps on it wait until they hand it back.
  hold(work: string): void {
    const key = `${this.who}/${work}`
    if (!this.held.has(key)) this.held.set(key, { since: Date.now(), waited: false })
  }

  // Whether the person has the page; an agent's step that asks is one that waited on it.
  holding(work: string, waits = false): boolean {
    const h = this.held.get(`${this.who}/${work}`)
    if (h && waits) h.waited = true
    return !!h
  }

  // Handed back: how long they had it, and whether the agent waited on it meanwhile.
  release(work: string): { ms: number; waited: boolean } | null {
    const key = `${this.who}/${work}`
    const h = this.held.get(key)
    this.held.delete(key)
    if (h && this.used.has(key)) this.used.set(key, Date.now())
    return h ? { ms: Date.now() - h.since, waited: h.waited } : null
  }

  // The sites this person signed in to, newest first, with when, and the computer of theirs one
  // was signed in to on.
  sites(): { site: string; at: string; computer: string | null }[] {
    const dir = join(this.profiles, this.who)
    if (!existsSync(dir)) return []
    return readdirSync(dir)
      .flatMap((site) => {
        const mark = [SIGNED_IN, SIGNED_IN_LIVE, ON_COMPUTER]
          .map((m) => join(dir, site, m))
          .find((f) => existsSync(f))
        const there = onComputerIn(join(dir, site))
        return mark
          ? [
              {
                site: there?.site ?? site,
                at: statSync(mark).mtime.toISOString(),
                computer: there?.computer ?? null,
              },
            ]
          : []
      })
      .sort((a, b) => b.at.localeCompare(a.at))
  }

  // Signed out of a site: its profile goes, with the site's cookies, and the next read asks again;
  // one on the person's computer is signed out of there.
  async signOut(site: string): Promise<void> {
    const pc = this.computerOf(site)
    if (pc) this.computers?.signOut(pc, site)
    const key = `${this.who}/${site}`
    await this.contexts
      .get(key)
      ?.close()
      .catch(() => undefined)
    this.contexts.delete(key)
    rmSync(join(this.profiles, this.who, site.replace(/[^a-z0-9.-]/gi, '_')), {
      recursive: true,
      force: true,
    })
  }

  private async waitTurn(host: string): Promise<void> {
    for (const a of this.reading.get(host) ?? []) a()
    const last = this.lastLoad.get(host)
    if (last !== undefined) {
      const gap = this.pace.minMs + Math.random() * (this.pace.maxMs - this.pace.minMs)
      const wait = last + gap - Date.now()
      if (wait > 0) await this.sleep(wait)
    }
    this.lastLoad.set(host, Date.now())
  }

  private async allowed(page: Page, url: string): Promise<void> {
    const u = new URL(url)
    let robots = this.robots.get(u.host)
    if (robots === undefined) {
      const res = await page.request.get(`${u.protocol}//${u.host}/robots.txt`).catch(() => null)
      robots = res?.ok() ? await res.text() : ''
      this.robots.set(u.host, robots)
    }
    if (!robotsAllow(robots, u.pathname + u.search))
      throw new Problem(
        `${u.host}'s robots rules ask readers not to read ${u.pathname}.`,
        'blocked',
      )
  }

  // Whether the person signed in to this site themselves, in its own Chrome profile.
  signedIn(url: string): boolean {
    const dir = this.profileOf(hostOf(url))
    return [SIGNED_IN, SIGNED_IN_LIVE, ON_COMPUTER].some((m) => existsSync(join(dir, m)))
  }

  // Whether this page still stops at a sign-in, looked at in the site's own profile: a password
  // box, or the account's name asked first on a page that says it signs in (Google asks the
  // address on one page and the password on the next).
  private async walled(context: BrowserContext, url: string): Promise<boolean> {
    const page = await context.newPage()
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded' })
      await page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => undefined)
      const text = await page.locator('body').innerText()
      return (await atSignIn(page)) && text.length < 4000
    } finally {
      await page.close()
    }
  }

  // The site on the browser here, for a person to sign in to through a live picture of it.
  async openLive(url: string): Promise<LiveBrowser> {
    const context = await this.context(hostOf(url))
    return new LiveBrowser(context, url, () => this.walled(context, url))
  }

  markSignedIn(url: string): void {
    const dir = this.profileOf(hostOf(url))
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, SIGNED_IN_LIVE), '')
  }

  private async load(
    url: string,
    options: { asPerson?: boolean } = {},
  ): Promise<{ page: Page; status: number }> {
    const host = hostOf(url)
    if (this.only && !this.only.includes(new URL(url).hostname))
      throw new Problem(`${host} is not one of the sites this browser may read.`)
    // read as the person only on a site they signed in to themselves
    if (options.asPerson && !this.signedIn(url))
      throw new Problem(`${host} needs you to sign in first.`, 'sign_in')
    const context = await this.context(host)
    const page = await context.newPage()
    if (!options.asPerson) await this.allowed(page, url)
    await this.waitTurn(host)
    const res = await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => undefined)
    const status = res?.status() ?? 0
    if (options.asPerson)
      try {
        refuseTurnedAway(url, page.url())
      } catch (err) {
        await page.close()
        throw err
      }
    const text = await page
      .locator('body')
      .innerText()
      .catch(() => '')
    if (
      status === 429 ||
      status === 403 ||
      status === 503 ||
      FRICTION.test(`${await page.title()} ${text.slice(0, 3000)}`)
    ) {
      await page.close()
      throw new Problem(
        `${host} asked whether a person is reading (${status || 'a check page'}); Alpha stopped there.`,
        'blocked',
      )
    }
    // a sign-in form the page hides (a header's, say) is not a wall in front of it
    const passwords = await page.locator('input[type="password"]:visible').count()
    if (passwords > 0 && text.length < 4000) {
      await page.close()
      throw new Problem(`${host} wants you to sign in before it shows this page.`, 'sign_in')
    }
    return { page, status }
  }

  // A read that its page must keep answering: each page it loads and each turn of a list it takes is
  // a sign of life, and a silence longer than silentMs ends it, with that site's window let go, so
  // the next read opens it afresh. A page that stopped answering (its tab crashed, the computer it
  // is on lost hold of it) once held a run for as long as its minutes lasted (13 Dec).
  private silentMs: number
  private reading = new Map<string, Set<() => void>>()
  private async answered<T>(url: string, read: () => Promise<T>): Promise<T> {
    const host = hostOf(url)
    let timer: ReturnType<typeof setTimeout> | undefined
    let alive = () => undefined as void
    const silence = new Promise<never>((_, reject) => {
      alive = () => {
        clearTimeout(timer)
        timer = setTimeout(() => {
          const key = `${this.who}/${siteOf(host)}`
          const held = this.contexts.get(key)
          this.contexts.delete(key)
          void held?.close().catch(() => undefined)
          reject(
            new Problem(
              `${host} stopped answering, so Alpha left the page. It is read again next time.`,
            ),
          )
        }, this.silentMs)
      }
    })
    const here = this.reading.get(host) ?? new Set()
    this.reading.set(host, here.add(alive))
    alive()
    try {
      return await Promise.race([read(), silence])
    } finally {
      clearTimeout(timer)
      here.delete(alive)
    }
  }

  open(url: string, options: { asPerson?: boolean } = {}): Promise<Snapshot> {
    return this.answered(url, () => this.opened(url, options))
  }

  private async opened(url: string, options: { asPerson?: boolean }): Promise<Snapshot> {
    const { page, status } = await this.load(url, options)
    try {
      const links = await page.$$eval('a[href]', (as) =>
        as.map((a) => ({
          text: (a.textContent ?? '').trim().replace(/\s+/g, ' '),
          href: (a as HTMLAnchorElement).href,
        })),
      )
      return {
        url: page.url(),
        status,
        title: await page.title(),
        text: (await page.locator('body').innerText()).slice(0, 60_000),
        links: links.filter((l) => l.href.startsWith('http')).slice(0, 500),
        html: (await page.content()).slice(0, 400_000),
      }
    } finally {
      await page.close()
    }
  }

  // Every page of a list, by its next link or button, until there is none (or a page repeats).
  extract(url: string, spec: ExtractSpec): Promise<Extracted> {
    return this.answered(url, () => this.extracted(url, spec))
  }

  private async extracted(url: string, spec: ExtractSpec): Promise<Extracted> {
    const items: Extracted['items'] = []
    const host = hostOf(url)
    const seen = new Set<string>([url])
    let pages = 0
    let { page } = await this.load(url)
    seen.add(await this.firstOf(page, spec.list))
    try {
      for (;;) {
        pages++
        const found = await this.listed(page, spec)
        if (spec.open) await this.openEach(page, spec, found)
        items.push(...found)
        const stop = spec.stop
        const done =
          !!stop &&
          found.length > 0 &&
          found.every((i) =>
            stop.words.some((w) => w.toLowerCase() === (i[stop.field] ?? '').toLowerCase()),
          )
        if (done || !spec.next || (spec.pages !== undefined && pages >= spec.pages)) break
        const next = page.locator(spec.next).first()
        const to = await next
          .evaluate((a) =>
            a.getAttribute('aria-disabled') === 'true' || a.hasAttribute('disabled')
              ? 'none'
              : a.getAttribute('href')
                ? (a as HTMLAnchorElement).href
                : 'click',
          )
          .catch(() => 'none')
        if (to === 'none') break
        if (to === 'click') {
          // a page turned by a button: the same page, its list replaced
          const before = await this.firstOf(page, spec.list)
          await this.waitTurn(host)
          await next.click()
          const turned = await page
            .waitForFunction(
              ([css, was]) => (document.querySelector(css)?.textContent ?? '') !== was,
              [spec.list, before] as const,
              { timeout: 15_000 },
            )
            .then(() => true)
            .catch(() => false)
          const now = await this.firstOf(page, spec.list)
          if (!turned || seen.has(now)) break
          seen.add(now)
        } else {
          if (seen.has(to)) break
          seen.add(to)
          await page.close()
          page = (await this.load(to)).page
        }
      }
    } finally {
      await page.close()
    }
    return { url, pages, items }
  }

  // The listings on the page as it is now, each field by its CSS, with its id and its address.
  private async listed(page: Page, spec: ExtractSpec): Promise<Extracted['items']> {
    const found: Extracted['items'] = await page.$$eval(
      spec.list,
      (nodes, fields) =>
        nodes.map((node) => {
          const out: Record<string, string> = {}
          for (const [name, f] of Object.entries(fields)) {
            const el = f.css === ':scope' ? node : node.querySelector(f.css)
            if (!el) continue
            const v = f.attr
              ? f.attr === 'href'
                ? (el as HTMLAnchorElement).href
                : el.getAttribute(f.attr)
              : el.textContent
            if (v) out[name] = v.trim().replace(/\s+/g, ' ')
          }
          return out
        }),
      spec.fields,
    )
    for (const item of found) this.identify(item, spec)
    return found
  }

  private identify(item: Extracted['items'][number], spec: ExtractSpec): void {
    if (spec.id) {
      const raw = item[spec.id.field] ?? ''
      // with a pattern, a listing it does not find an ID in has none (never its whole text)
      const m = spec.id.pattern ? new RegExp(spec.id.pattern).exec(raw) : null
      const id = spec.id.pattern ? (m ? (m[1] ?? m[0]) : '') : raw
      if (id) item._id = id
    }
    const link = Object.entries(item).find(([k, v]) => !k.startsWith('_') && /^https?:\/\//.test(v))
    if (link) item._url = link[1]
  }

  private async firstOf(page: Page, css: string): Promise<string> {
    return page
      .locator(css)
      .first()
      .textContent({ timeout: 5_000 })
      .catch(() => '')
      .then((t) => t ?? '')
  }

  // Each listing not known yet is clicked, at a person's pace, for the address it opens; the
  // reader comes back to the list each time, and stops if the list does not come back.
  private async openEach(page: Page, spec: ExtractSpec, found: Extracted['items']): Promise<void> {
    const open = spec.open
    if (!open) return
    const host = hostOf(page.url())
    const list = page.url()
    const known = new Set((spec.known ?? []).map((k) => k.toLowerCase()))
    for (const [i, item] of found.entries()) {
      if (item[open.field] || (item._id && known.has(item._id.toLowerCase()))) continue
      const before = await this.firstOf(page, spec.list)
      const node = page.locator(spec.list).nth(i)
      await this.waitTurn(host)
      await (open.css ? node.locator(open.css).first() : node).click()
      const moved = await page
        .waitForURL((u) => u.href !== list, { timeout: 15_000 })
        .then(() => true)
        .catch(() => false)
      if (!moved) continue
      const landed = page.url()
      const robots = this.robots.get(hostOf(landed)) ?? ''
      const u = new URL(landed)
      if (robotsAllow(robots, u.pathname + u.search)) {
        item[open.field] = landed
        this.identify(item, spec)
      }
      await page.goBack({ waitUntil: 'domcontentloaded' })
      const back = await page
        .waitForFunction(
          ([css, was]) => (document.querySelector(css)?.textContent ?? '') === was,
          [spec.list, before] as const,
          { timeout: 15_000 },
        )
        .then(() => true)
        .catch(() => false)
      if (!back)
        throw new Problem(
          `${host}'s list did not come back after opening a listing; Alpha stopped.`,
        )
    }
  }

  // A list that grows as it is scrolled (a site's connections, say), read as the person: each
  // link whose path matches, with its own words and the words of its card (the largest part of the
  // page around it that holds no other such link, and no more words than a card has). Scrolled at a
  // person's pace by bringing the last link into view (a list may scroll inside the page), pressing
  // a "show more" button when there is one, until it stops growing, or a round finds only links
  // already known (the newest first).
  scrollLinks(url: string, options: ScrollSpec): Promise<Scrolled> {
    return this.answered(url, () => this.scrolled(url, options))
  }

  private async scrolled(url: string, options: ScrollSpec): Promise<Scrolled> {
    const host = hostOf(url)
    const known = new Set(options.known ?? [])
    const found = new Map<string, { href: string; text: string; card: string }>()
    const { page } = await this.load(url, options)
    let rounds = 0
    let still = 0
    let ended: 'end' | 'known' | 'rounds' = 'rounds'
    let words = ''
    let listed = false
    try {
      for (; rounds < (options.rounds ?? 400); rounds++) {
        const now = await page.$$eval(
          'a[href]',
          (as, [pattern, seen, most]) => {
            const re = new RegExp(pattern)
            const done = new Set(seen)
            const pathOf = (a: Element) => {
              try {
                const u = new URL((a as HTMLAnchorElement).href)
                return re.test(u.pathname) ? `${u.origin}${u.pathname}` : null
              } catch {
                return null
              }
            }
            const others = (el: Element, href: string) =>
              [...el.querySelectorAll('a[href]')].some((x) => {
                const p = pathOf(x)
                return p !== null && p !== href
              })
            return as.flatMap((a) => {
              const href = pathOf(a)
              // a link already read with its card is not read again
              if (!href || done.has(href)) return []
              let card: Element = a
              // a page's one such link would have the whole page for its card
              while (
                card.parentElement &&
                !others(card.parentElement, href) &&
                (card.parentElement.innerText ?? '').length <= most
              )
                card = card.parentElement
              return [
                {
                  href,
                  text: ((a as HTMLElement).innerText ?? '').trim(),
                  card: ((card as HTMLElement).innerText ?? '').trim(),
                },
              ]
            })
          },
          [
            options.pattern,
            [...found.values()].filter((f) => f.card).map((f) => f.href),
            CARD_MOST,
          ] as const,
        )
        const items = options.cards
          ? await page.$$eval(
              `[${options.cards.attribute}]`,
              (els, [attribute, pattern]) => {
                const re = new RegExp(pattern)
                return els.flatMap((el) => {
                  const id = re.exec(el.getAttribute(attribute) ?? '')?.[1]
                  if (!id) return []
                  const card = ((el as HTMLElement).innerText ?? '').trim()
                  return card ? [{ href: id, text: card.split('\n')[0]?.trim() ?? '', card }] : []
                })
              },
              [options.cards.attribute, options.cards.pattern] as const,
            )
          : []
        // a link met before the list came (the item open beside it) is none of the list
        if (items.length && !listed) {
          listed = true
          found.clear()
        }
        let fresh = 0
        let unknown = 0
        for (const l of listed ? items : now) {
          const was = found.get(l.href)
          if (!was) {
            fresh++
            if (!known.has(l.href)) unknown++
          }
          if (!was || l.text.length > was.text.length || l.card.length > was.card.length)
            found.set(l.href, {
              href: l.href,
              text: l.text.length > (was?.text.length ?? -1) ? l.text : (was?.text ?? ''),
              card: l.card.length > (was?.card.length ?? -1) ? l.card : (was?.card ?? ''),
            })
        }
        // the newest come first: a round of only known links means the rest is known too
        if (known.size && fresh > 0 && unknown === 0) {
          ended = 'known'
          break
        }
        still = fresh ? 0 : still + 1
        if (still >= 3) {
          ended = 'end'
          break
        }
        const text = await page
          .locator('body')
          .innerText()
          .catch(() => '')
        if (FRICTION.test(`${await page.title()} ${text.slice(0, 3000)}`))
          throw new Problem(
            `${host} asked whether a person is reading; Alpha stopped there.`,
            'blocked',
          )
        if (options.asPerson) refuseTurnedAway(url, page.url())
        words = text.slice(0, 4000)
        await this.waitTurn(host)
        const more = page.getByRole('button', { name: /show more|load more|see more/i }).last()
        // (a list of cards is scrolled only: such a button there is the open item's, beside it)
        if (!listed && (await more.isVisible().catch(() => false)))
          await more.click().catch(() => undefined)
        // the last link brought into view scrolls whatever holds the list; the page too
        await page
          .evaluate(
            ([pattern, attribute, card]) => {
              const items = attribute
                ? [...document.querySelectorAll(`[${attribute}]`)].filter((x) =>
                    new RegExp(card).test(x.getAttribute(attribute) ?? ''),
                  )
                : []
              const re = new RegExp(pattern)
              const links = [...document.querySelectorAll('a[href]')].filter((a) => {
                try {
                  return re.test(new URL((a as HTMLAnchorElement).href).pathname)
                } catch {
                  return false
                }
              })
              ;(items.at(-1) ?? links.at(-1))?.scrollIntoView({ block: 'end' })
              window.scrollTo(0, document.body.scrollHeight)
            },
            [
              options.pattern,
              options.cards?.attribute ?? '',
              options.cards?.pattern ?? '',
            ] as const,
          )
          .catch(() => undefined)
        await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => undefined)
      }
    } finally {
      await page.close()
    }
    return { url, rounds, ended, links: [...found.values()], words }
  }

  // What a CSS selector finds on a page: how many, and the first few as HTML, so a reader's
  // extraction can be written and checked.
  async inspect(
    url: string,
    css: string,
    samples = 3,
  ): Promise<{ url: string; count: number; html: string[] }> {
    const { page } = await this.load(url)
    try {
      const html = await page
        .$$eval(css, (nodes) => nodes.map((n) => n.outerHTML))
        .catch(() => [] as string[])
      return {
        url: page.url(),
        count: html.length,
        html: html.slice(0, samples).map((h) => h.slice(0, 4000)),
      }
    } finally {
      await page.close()
    }
  }

  // The site in the person's own Google Chrome, where they sign in themselves; Alpha never sees or
  // types what they type.
  async signIn(url: string): Promise<void> {
    const host = hostOf(url)
    const chrome = chromePath()
    if (!chrome) throw new Problem('Signing in to a site needs Google Chrome on this Mac.')
    const key = `${this.who}/${siteOf(host)}`
    await this.contexts.get(key)?.close()
    this.contexts.delete(key)
    const dir = this.profileOf(host)
    // the reading browser's profile is not one Chrome can keep, and it holds no sign-in
    if (existsSync(dir) && !existsSync(join(dir, SIGNED_IN)))
      rmSync(dir, { recursive: true, force: true })
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, SIGNED_IN), '')
    // its own Chrome, apart from the person's everyday one, as a small window of its own, as a
    // site's own sign-in pop-up opens: no tabs and no toolbar (Kenil, 22 Nov); it ends when they
    // quit it
    const window = spawn(
      chrome,
      [
        `--user-data-dir=${dir}`,
        '--no-first-run',
        '--no-default-browser-check',
        `--app=${url}`,
        '--window-size=520,760',
      ],
      { stdio: 'ignore' },
    )
    await new Promise<void>((resolve, reject) => {
      window.on('exit', () => resolve())
      window.on('error', (err) => reject(new Problem(`Google Chrome did not open: ${err.message}`)))
    })
  }

  async close(): Promise<void> {
    for (const c of this.contexts.values()) await c.close().catch(() => undefined)
    this.contexts.clear()
  }
}
