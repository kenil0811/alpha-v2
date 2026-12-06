// A journey's made-up site, served on loopback from the repository, never a real one. A later
// step can move it to another state: a page in the site's states/<state>/ folder is
// served over the page of the same name, at the same address, as a real site changes its pages.
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import { join, normalize } from 'node:path'

export interface Site {
  server: Server
  url: string
  dir: string
  state: string | null
  requests: string[] // every address asked of it, its path and query, for site_requests
}

export function serve(dir: string, state: string | null = null): Promise<Site> {
  const site = { dir, state, requests: [] as string[] } as Site
  const server = createServer((req, res) => {
    site.requests.push(req.url ?? '/')
    // a folder's address is its index.html, as a real site's front page is
    const asked = normalize(decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/'))
    const path = asked.endsWith('/') ? `${asked}index.html` : asked
    const now = site.state ? join(site.dir, 'states', site.state, path) : null
    const file = now && existsSync(now) ? now : join(site.dir, path)
    if (!file.startsWith(site.dir) || !existsSync(file)) {
      res.writeHead(404).end('Not found')
      return
    }
    res.writeHead(200, { 'content-type': file.endsWith('.txt') ? 'text/plain' : 'text/html' })
    res.end(readFileSync(file))
  })
  return new Promise((r) =>
    server.listen(0, '127.0.0.1', () => {
      const a = server.address()
      site.server = server
      site.url = `http://127.0.0.1:${typeof a === 'object' && a ? a.port : 0}`
      r(site)
    }),
  )
}

// A made-up folder (a connector, a kit) copied for one journey, the files whose names fit said as
// the site: {site} its address, {other} the same site by another name, {host} its host.
export function filledCopy(from: string, url: string, files: RegExp): string {
  const dir = mkdtempSync(join(tmpdir(), 'alpha-journey-folder-'))
  cpSync(from, dir, { recursive: true })
  for (const f of readdirSync(dir, { recursive: true, encoding: 'utf8' }))
    if (files.test(f))
      writeFileSync(
        join(dir, f),
        readFileSync(join(dir, f), 'utf8')
          .replaceAll('{site}', url)
          .replaceAll('{other}', url.replace('127.0.0.1', 'localhost'))
          .replaceAll('{host}', new URL(url).host),
      )
  return dir
}
