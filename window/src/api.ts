// The window's only way to the core: HTTP with the per-install token, and one websocket.
import type { LiveEvent } from '@alpha/core/api'

const KEY = 'alpha-token'

// The address the core prints carries the token once: the window keeps it in this tab's storage and
// takes it out of the address as it loads, so no link, history entry or picture shows it. It goes
// to the core in a header only, a socket's among its protocols.
export function token(): string {
  const fromUrl = new URLSearchParams(window.location.search).get('t')
  if (fromUrl) {
    try {
      sessionStorage.setItem(KEY, fromUrl)
    } catch {
      // a private window: the token stays in the address
    }
    return fromUrl
  }
  try {
    return sessionStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

// The address without its token, or null when it carries none.
export function withoutToken(href: string): string | null {
  const url = new URL(href)
  if (!url.searchParams.has('t')) return null
  url.searchParams.delete('t')
  return url.href
}

// As the window loads: the token out of the address, once this tab's storage holds it (where it
// cannot, a private window, it stays, or a reload would lose it).
if (typeof window !== 'undefined') {
  const t = token()
  const clean = withoutToken(window.location.href)
  let kept = false
  try {
    kept = !!t && sessionStorage.getItem(KEY) === t
  } catch {
    // no storage: kept stays false
  }
  if (clean && kept) window.history.replaceState(window.history.state, '', clean)
}

// The protocols a socket asks for: Alpha's own, and the token as another, where there is one.
export const socketProtocols = (): string[] => {
  const t = token()
  return t ? ['alpha', `alpha-token.${t}`] : ['alpha']
}

// A refusal in the core's words, and its code when it gave one: what the window acts on (a way back
// from a thing that is gone, System Settings after a no), never the words (rules R8).
export class Problem extends Error {
  readonly code: string | undefined
  constructor(words: string, code?: string) {
    super(words)
    this.code = code
  }
}

// The core said the thing is not there (its page gives a way back), not that it failed to answer.
export const isGone = (err: unknown) => err instanceof Problem && err.code === 'gone'

// The window's words for a core that gave none: it is on this Mac, so "not answering" is the
// whole story.
export const NOT_ANSWERING = "Alpha isn't answering right now."

// A failure in words a person reads: the core's own when it refused, else the line above (never
// the browser's, like "Load failed").
export function wordsOf(err: unknown): string {
  return err instanceof Problem ? err.message : NOT_ANSWERING
}

// Every change on its way to the core, counted, so the window shows it is working (ui/working.tsx).
let writing = 0
const watchers = new Set<() => void>()
export const changesOnTheirWay = () => writing
export function watchChanges(f: () => void): () => void {
  watchers.add(f)
  return () => watchers.delete(f)
}
const told = (by: number) => {
  writing += by
  for (const f of watchers) f()
}

async function call<T>(
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<T> {
  if (method === 'GET') return send<T>(method, path, body, headers)
  told(1)
  try {
    return await send<T>(method, path, body, headers)
  } finally {
    told(-1)
  }
}

async function send<T>(
  method: string,
  path: string,
  body: unknown,
  headers: Record<string, string>,
): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: {
      'x-alpha-token': token(),
      ...(body !== undefined && !(body instanceof Blob)
        ? { 'content-type': 'application/json' }
        : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: body instanceof Blob ? body : JSON.stringify(body) } : {}),
  })
  const data = (await res.json().catch(() => ({}))) as T & { problem?: string; code?: string }
  // a session that ran out: the sign-in page again
  if (res.status === 401) window.dispatchEvent(new Event('alpha:signed-out'))
  if (!res.ok) throw new Problem(data.problem ?? NOT_ANSWERING, data.code)
  return data
}

export const api = {
  get: <T>(path: string) => call<T>('GET', path),
  post: <T>(path: string, body: unknown = {}) => call<T>('POST', path, body),
  put: <T>(path: string, body: unknown = {}) => call<T>('PUT', path, body),
  delete: <T>(path: string) => call<T>('DELETE', path),
  upload: (file: File) =>
    call<{ hash: string; name: string; readable: boolean; pieces: number }>(
      'POST',
      '/api/files',
      file,
      {
        'content-type': file.type || 'application/octet-stream',
        'x-file-name': encodeURIComponent(file.name),
      },
    ),
  // a file dropped on a row: kept there at once
  uploadTo: <T>(path: string, file: File) =>
    call<T>('POST', path, file, {
      'content-type': file.type || 'application/octet-stream',
      'x-file-name': encodeURIComponent(file.name),
    }),
  // a picture or a file the core keeps, fetched with the token in its header: shown from a blob
  // address (ui/core-file.tsx), never from one that carries the token
  blob: async (path: string): Promise<Blob> => {
    const res = await fetch(path, { headers: { 'x-alpha-token': token() } })
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { problem?: string }
      throw new Problem(data.problem ?? NOT_ANSWERING)
    }
    return res.blob()
  },
  // a file the core makes (an export), saved by the browser under the name given
  download: async (path: string, body: unknown, name: string) => {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'x-alpha-token': token(), 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { problem?: string }
      throw new Problem(data.problem ?? NOT_ANSWERING)
    }
    const url = URL.createObjectURL(await res.blob())
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  },
}

// A core back with a newer window (Alpha restarted after a change): this page reloads, so it
// never shows the old one's screens against the new core.
let build: string | null | undefined
async function sameBuild(): Promise<void> {
  const h = await fetch('/api/health')
    .then((r) => r.json() as Promise<{ build?: string | null }>)
    .catch(() => null)
  if (!h) return
  if (build === undefined) build = h.build ?? null
  else if (h.build && h.build !== build) window.location.reload()
}

// Live events from the core; reconnects when the core comes back. While the socket is not open (a
// browser or a relay in between that will not carry it: Safari through iCloud Private Relay), the
// window asks again every few seconds as though told the world moved, and whenever the person comes
// back to the tab, so a screen is never left stale until a reload.
export function listen(on: (e: LiveEvent) => void): () => void {
  let ws: WebSocket | null = null
  let closed = false
  let live = false
  let retry: ReturnType<typeof setTimeout> | undefined
  const asked = setInterval(() => {
    if (!live && document.visibilityState === 'visible') on({ type: 'lines' })
  }, 4000)
  const back = () => {
    if (document.visibilityState === 'visible') on({ type: 'lines' })
  }
  document.addEventListener('visibilitychange', back)
  const open = () => {
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws'
    ws = new WebSocket(`${proto}://${window.location.host}/ws`, socketProtocols())
    ws.onmessage = (m) => on(JSON.parse(String(m.data)) as LiveEvent)
    ws.onopen = () => {
      live = true
      on({ type: 'lines' })
      void sameBuild()
    }
    ws.onclose = () => {
      live = false
      if (!closed) retry = setTimeout(open, 1500)
    }
  }
  open()
  return () => {
    closed = true
    clearTimeout(retry)
    clearInterval(asked)
    document.removeEventListener('visibilitychange', back)
    ws?.close()
  }
}
