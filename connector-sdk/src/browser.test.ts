// The browser engine against pages served on this machine: never a real site.
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { BrowserEngine, ensureBrowser, robotsAllow } from './browser.ts'

const BROWSERS = join(import.meta.dirname, '..', '..', '.data', 'browsers')

const list = (page: number) => `<html><head><title>Firms for sale</title></head><body>
  <div class="listing"><a class="t" href="/firm/IL${page}01">Tax practice ${page}01</a><span class="p">$${page}00,000</span></div>
  <div class="listing"><a class="t" href="/firm/CA${page}02">Bookkeeping firm ${page}02</a><span class="p">Not listed</span></div>
  ${page === 1 ? '<a class="next" href="/list?page=2">Next</a>' : ''}
</body></html>`

// An app's list: pages turned by a button, and each listing's address shown only on a click.
const app = `<html><body><div id="rows"></div><button class="next">Next</button><script>
  const pages = [[['A1', 'Tax practice A1'], ['B2', 'Payroll firm B2']], [['C3', 'Audit firm C3']]]
  let at = 0
  const show = () => {
    document.getElementById('rows').innerHTML = pages[at]
      .map(([id, name]) => '<div class="row" data-id="' + id + '"><span class="n">' + name + '</span></div>')
      .join('')
    for (const r of document.querySelectorAll('.row'))
      r.onclick = () => { sessionStorage.setItem('at', String(at)); location.href = '/deal/' + r.dataset.id }
    if (at === pages.length - 1) document.querySelector('.next').setAttribute('disabled', '')
  }
  at = Number(sessionStorage.getItem('at') ?? 0)
  document.querySelector('.next').onclick = () => { at++; show() }
  show()
</script></body></html>`

// A list that grows: the newest first, four more each time it is scrolled to its end or its
// Show more button is pressed, twelve in all.
const growing = `<html><body><ul id="people"></ul><button id="more">Show more results</button><script>
  let shown = 0
  const add = () => {
    const ul = document.getElementById('people')
    for (let i = shown; i < Math.min(shown + 4, 12); i++)
      ul.insertAdjacentHTML('beforeend', '<li><a href="/in/p' + i + '/"><img alt=""></a><div><a href="/in/p' + i + '/?mini=1">Person ' + i + '</a><p>Broker at Firm ' + i + '</p><time>Connected on October ' + (i + 1) + ', 2026</time></div><button>Message</button></li>')
    shown = Math.min(shown + 4, 12)
    document.body.style.height = (shown * 400 + 2000) + 'px'
  }
  add()
  document.getElementById('more').onclick = add
  addEventListener('scroll', () => { if (innerHeight + scrollY >= document.body.scrollHeight - 50) add() })
</script></body></html>`

const PAGES: Record<string, [number, string]> = {
  '/app': [200, app],
  '/people': [200, growing],
  '/deal/A1': [200, '<html><body>A1</body></html>'],
  '/deal/B2': [200, '<html><body>B2</body></html>'],
  '/deal/C3': [200, '<html><body>C3</body></html>'],
  '/robots.txt': [200, 'User-agent: *\nDisallow: /private\n'],
  '/list': [200, list(1)],
  '/list?page=2': [200, list(2)],
  '/sold': [
    200,
    `<html><body><div class="listing"><a class="t" href="/firm/IL301">Sold practice</a><span class="p">SOLD</span></div>
    <a class="next" href="/list">Next</a></body></html>`,
  ],
  '/check': [
    200,
    '<html><head><title>Just a moment</title></head><body>Verify you are human</body></html>',
  ],
  '/portal': [
    200,
    '<html><body><form><input type="email"><input type="password"></form></body></html>',
  ],
  '/busy': [429, '<html><body>Slow down</body></html>'],
  // a signed-in site that doubts its reader sends them elsewhere, in words of its own
  '/doubted': [
    200,
    '<html><body><script>location.replace("/checkpoint/lg/1")</script></body></html>',
  ],
  '/checkpoint/lg/1': [200, '<html><body>Un momento: prueba que eres tú</body></html>'],
  // a list of cards that are no links, the one link the item open beside it
  '/cards': [
    200,
    `<html><body><nav>0 notifications</nav><main>99+ results</main>${[1, 2, 3]
      .map(
        (n) =>
          `<div role="button" componentkey="card-ref-${n}"><div componentkey="card-ref-${n}"><p>Broker ${n}</p><p>Firm ${n}</p></div></div>`,
      )
      .join(
        '',
      )}<aside><a href="/in/p1/">Broker 1</a><p>All of the page beside it</p></aside></body></html>`,
  ],
  // one link of its kind on a long page: its card is never the whole page
  '/one': [
    200,
    `<html><body><nav>0 notifications</nav><div id="job"><a href="/in/p1/">Ann Lee</a><p>Broker at Firm 1</p></div><main>${'Words of the page around it. '.repeat(80)}</main></body></html>`,
  ],
  // a page whose script takes the tab for good once it has loaded
  '/stuck': [
    200,
    '<html><body><h1>Jobs</h1><script>setTimeout(() => { for (;;) {} }, 300)</script></body></html>',
  ],
  '/with-header-login': [
    200,
    '<html><body><form style="display:none"><input type="password"></form><h1>Firms for sale</h1></body></html>',
  ],
}

let server: Server
let base: string
let profiles: string
const waits: number[] = []

beforeAll(async () => {
  await ensureBrowser(BROWSERS)
  server = createServer((req, res) => {
    const [status, body] = PAGES[req.url ?? ''] ?? [404, 'Not found']
    res.writeHead(status, {
      'content-type': req.url === '/robots.txt' ? 'text/plain' : 'text/html',
    })
    res.end(body)
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  const address = server.address()
  base = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`
  profiles = mkdtempSync(join(tmpdir(), 'alpha-browser-'))
}, 120_000)

afterAll(async () => {
  await new Promise((r) => server.close(r))
  rmSync(profiles, { recursive: true, force: true })
})

function engine() {
  return new BrowserEngine({
    browsers: BROWSERS,
    profiles,
    pace: { minMs: 5000, maxMs: 5000 },
    sleep: async (ms) => {
      waits.push(Math.round(ms / 1000))
    },
  })
}

describe('the browser engine', () => {
  it('reads every page of a list at a person’s pace, with each listing’s own id', async () => {
    const e = engine()
    waits.length = 0
    const out = await e.extract(`${base}/list`, {
      list: '.listing',
      fields: { title: { css: '.t' }, link: { css: '.t', attr: 'href' }, price: { css: '.p' } },
      next: 'a.next',
      id: { field: 'link', pattern: '/firm/([A-Z]{2}\\d+)' },
    })
    await e.close()
    expect(out.pages).toBe(2)
    expect(out.items.map((i) => [i._id, i.title, i.price])).toEqual([
      ['IL101', 'Tax practice 101', '$100,000'],
      ['CA102', 'Bookkeeping firm 102', 'Not listed'],
      ['IL201', 'Tax practice 201', '$200,000'],
      ['CA202', 'Bookkeeping firm 202', 'Not listed'],
    ])
    expect(out.items[0]?._url).toBe(`${base}/firm/IL101`)
    expect(waits).toHaveLength(1) // the second page waited its turn
  }, 60_000)

  it('turns an app’s pages by its button, and clicks each new listing for its address', async () => {
    const e = engine()
    const out = await e.extract(`${base}/app`, {
      list: '.row',
      fields: { name: { css: '.n' }, ref: { css: ':scope', attr: 'data-id' } },
      next: 'button.next',
      id: { field: 'ref' },
      open: { field: 'link' },
      known: ['b2'],
    })
    await e.close()
    expect(out.pages).toBe(2)
    expect(out.items.map((i) => [i._id, i.name, i.link ?? null])).toEqual([
      ['A1', 'Tax practice A1', `${base}/deal/A1`],
      ['B2', 'Payroll firm B2', null], // known, so not opened
      ['C3', 'Audit firm C3', `${base}/deal/C3`],
    ])
    expect(out.items[0]?._url).toBe(`${base}/deal/A1`)
  }, 120_000)

  it('stops at a page of only sold listings, when the site lists those last', async () => {
    const e = engine()
    const out = await e.extract(`${base}/sold`, {
      list: '.listing',
      fields: { title: { css: '.t' }, status: { css: '.p' } },
      next: 'a.next',
      stop: { field: 'status', words: ['Sold'] },
    })
    await e.close()
    expect(out.pages).toBe(1)
  }, 60_000)

  it('stops at a bot check, a sign-in and a rate limit, and keeps to robots rules', async () => {
    const e = engine()
    await expect(e.open(`${base}/check`)).rejects.toThrow(/asked whether a person is reading/)
    await expect(e.open(`${base}/portal`)).rejects.toThrow(/wants you to sign in/)
    expect((await e.open(`${base}/with-header-login`)).text).toContain('Firms for sale')
    await expect(e.open(`${base}/busy`)).rejects.toThrow(/429/)
    await expect(e.open(`${base}/private/deals`)).rejects.toThrow(/robots rules/)
    await e.close()
  }, 60_000)

  it('scrolls a growing list to its end, and stops at what it knows', async () => {
    const e = engine()
    const all = await e.scrollLinks(`${base}/people`, { pattern: '^/in/[^/]+/?$' })
    expect(all.links.map((l) => l.href)).toEqual(
      Array.from({ length: 12 }, (_, i) => `${base}/in/p${i}/`),
    )
    expect(all.links[0]?.card).toMatch(/Person 0\s+Broker at Firm 0\s+Connected on October 1, 2026/)
    const fresh = await e.scrollLinks(`${base}/people`, {
      pattern: '^/in/[^/]+/?$',
      known: all.links.slice(0, 8).map((l) => l.href),
    })
    await e.close()
    // the first screen held only known ones: nothing further is read
    expect(fresh.rounds).toBe(0)
  }, 60_000)

  it('reads as the person only a site they signed in to themselves', async () => {
    const e = engine()
    expect(e.signedIn(`${base}/people`)).toBe(false)
    await expect(e.open(`${base}/people`, { asPerson: true })).rejects.toMatchObject({
      kind: 'sign_in',
    })
    await e.close()
  }, 60_000)

  it('stops where a signed-in site sends its reader to a check page, whatever its words', async () => {
    const e = engine().as('u_ann')
    e.markSignedIn(`${base}/doubted`)
    await expect(e.open(`${base}/doubted`, { asPerson: true })).rejects.toMatchObject({
      kind: 'blocked',
    })
    await expect(
      e.scrollLinks(`${base}/doubted`, { pattern: '^/in/', asPerson: true }),
    ).rejects.toMatchObject({ kind: 'blocked' })
    // a page with none of the links asked for says its words, so its reader can tell why
    const none = await e.scrollLinks(`${base}/with-header-login`, {
      pattern: '^/in/',
      asPerson: true,
    })
    expect(none).toMatchObject({ links: [], words: expect.stringContaining('Firms for sale') })
    const cards = await e.scrollLinks(`${base}/cards`, {
      pattern: '^/in/',
      cards: { attribute: 'componentkey', pattern: '^card-ref-(\\d+)$' },
      asPerson: true,
    })
    expect(cards.links.map((l) => [l.href, l.text, l.card.replace(/\s+/g, ' ')])).toEqual([
      ['1', 'Broker 1', 'Broker 1 Firm 1'],
      ['2', 'Broker 2', 'Broker 2 Firm 2'],
      ['3', 'Broker 3', 'Broker 3 Firm 3'],
    ])
    const one = await e.scrollLinks(`${base}/one`, { pattern: '^/in/', asPerson: true })
    expect(one.links.map((l) => l.card)).toEqual([
      expect.stringMatching(/^Ann Lee\s+Broker at Firm 1$/),
    ])
    await e.close()
  }, 60_000)

  it('leaves a page that stopped answering, and opens the site afresh after', async () => {
    const e = new BrowserEngine({
      browsers: BROWSERS,
      profiles,
      pace: { minMs: 0, maxMs: 0 },
      silentMs: 3_000,
    }).as('u_stuck')
    const t0 = Date.now()
    await expect(e.scrollLinks(`${base}/stuck`, { pattern: '^/in/' })).rejects.toThrow(
      /stopped answering, so Alpha left the page/,
    )
    expect(Date.now() - t0).toBeLessThan(15_000)
    expect((await e.open(`${base}/with-header-login`)).text).toContain('Firms for sale')
    await e.close()
  }, 60_000)

  it('reads only the hosts it is given, when it is given some', async () => {
    const only = new BrowserEngine({
      browsers: BROWSERS,
      profiles,
      pace: { minMs: 0, maxMs: 0 },
      only: ['127.0.0.1'],
    })
    await expect(only.open('https://example.com/listings')).rejects.toThrow(/may read/)
    await only.close()
  })

  it('reads robots rules for every reader, the longest rule winning', () => {
    const robots =
      'User-agent: Googlebot\nDisallow: /\n\nUser-agent: *\nDisallow: /listings/\nAllow: /listings/public\n'
    expect(robotsAllow(robots, '/about')).toBe(true)
    expect(robotsAllow(robots, '/listings/42')).toBe(false)
    expect(robotsAllow(robots, '/listings/public/42')).toBe(true)
    expect(robotsAllow('', '/anything')).toBe(true)
  })

  it('reads a wildcard and an end in robots rules as patterns, not as cut-off paths', () => {
    const robots =
      'User-agent: *\nAllow: /\nDisallow: /*_rsc=\nDisallow: *?lightbox=\nDisallow: /*.pdf$\n'
    expect(robotsAllow(robots, '/listings')).toBe(true)
    expect(robotsAllow(robots, '/listings?_rsc=1a2b')).toBe(false)
    expect(robotsAllow(robots, '/gallery?lightbox=3')).toBe(false)
    expect(robotsAllow(robots, '/brochure.pdf')).toBe(false)
    expect(robotsAllow(robots, '/brochure.pdf?v=2')).toBe(true)
  })

  it('reads a group of several User-agent lines, and the groups after it apart', () => {
    const robots =
      'User-agent: Bingbot\nUser-agent: *\nDisallow: /private\n\nUser-agent: PetalBot\nDisallow: /\n'
    expect(robotsAllow(robots, '/private/1')).toBe(false)
    expect(robotsAllow(robots, '/listings')).toBe(true)
  })
})
