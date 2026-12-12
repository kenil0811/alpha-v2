// Outlook: the person's Microsoft 365 mail, calendar and contacts through Microsoft Graph, signed in
// as them with their organisation's own sign-in app, so it reaches only their own. It reads, saves a
// draft in their Drafts and sends from their mailbox, a send always on their yes (core plan A2):
// Inbox and Sent Items land in the same Mail table as Gmail's, with the same fields, so what reads
// Mail reads both; events and contacts in the Events and Contacts every source shares (calendar.ts).
// The first read goes back 90 days; each one after asks Graph only what changed.
import { readFileSync } from 'node:fs'
import {
  type Call,
  CONTACTS,
  type Connector,
  defineTool,
  EVENTS,
  eventsTool,
  findTool,
  type ItemFile,
  keeps,
  Problem,
} from '@alpha/connector-sdk'
import { z } from 'zod'
import { contacts, events, type Get } from './calendar.ts'

const GRAPH = 'https://graph.microsoft.com/v1.0'
const DAY = 86_400_000
const SHAPE = 'o1' // the cursor's shape: a newer one reads from scratch
const FOLDERS = [
  { id: 'inbox', name: 'Inbox' },
  { id: 'sentitems', name: 'Sent Items' },
] as const
const SELECT =
  'id,internetMessageId,conversationId,subject,from,toRecipients,ccRecipients,receivedDateTime,isRead,flag,hasAttachments,categories'

interface Ask {
  method?: 'GET' | 'POST' | 'DELETE'
  body?: unknown
  prefer?: string[]
}

// One Graph call as the person, with the short-lived token the core renews. path is Graph's own
// next address, or one under v1.0.
export async function graph<T>(c: Call, path: string, ask: Ask = {}): Promise<T> {
  const token = await c.host.secret()
  if (!token) throw new Problem('Sign in with Microsoft to finish connecting.', 'sign_in')
  const res = await fetch(path.startsWith('https://') ? path : `${GRAPH}${path}`, {
    method: ask.method ?? 'GET',
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/json',
      ...(ask.body ? { 'content-type': 'application/json' } : {}),
      ...(ask.prefer?.length ? { prefer: ask.prefer.join(', ') } : {}),
    },
    ...(ask.body ? { body: JSON.stringify(ask.body) } : {}),
    signal: AbortSignal.timeout(60_000),
  })
  // a send is accepted and a delete done with nothing to say
  if (res.status === 202 || res.status === 204) return {} as T
  if (res.ok) return (await res.json()) as T
  const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } }
  const said = body.error?.message ?? `${res.status} ${res.statusText}`
  if (res.status === 401)
    throw new Problem(`Microsoft no longer takes this sign-in: sign in again. (${said})`, 'sign_in')
  if (res.status === 429 || res.status === 503) {
    const after = Number(res.headers.get('retry-after'))
    throw new Problem(`Microsoft asked Alpha to wait: ${said}`, 'busy', {
      ...(after > 0 ? { retryAfterMs: after * 1000 } : {}),
    })
  }
  if (res.status === 403)
    throw new Problem(`Microsoft does not let Alpha do that for this account: ${said}`, 'blocked')
  if (res.status === 404) throw new Problem(`Microsoft has no such thing: ${said}`, 'gone')
  throw new Problem(`Microsoft said no: ${said}`)
}

interface Address {
  emailAddress?: { name?: string; address?: string }
}

interface Message {
  id: string
  internetMessageId?: string
  conversationId?: string
  subject?: string
  from?: Address
  toRecipients?: Address[]
  ccRecipients?: Address[]
  receivedDateTime?: string
  isRead?: boolean
  flag?: { flagStatus?: string }
  hasAttachments?: boolean
  categories?: string[]
  body?: { contentType?: string; content?: string }
  '@removed'?: unknown
}

interface Page<T> {
  value: T[]
  '@odata.nextLink'?: string
  '@odata.deltaLink'?: string
}

// As Gmail writes them: "Name <address>", and the addresses alone.
const named = (list: Address[] | undefined) =>
  (list ?? [])
    .map(({ emailAddress: a }) =>
      a?.name && a.name !== a.address ? `${a.name} <${a.address ?? ''}>` : (a?.address ?? ''),
    )
    .filter(Boolean)
    .join(', ')
const plain = (list: Address[] | undefined) =>
  (list ?? [])
    .map(({ emailAddress: a }) => a?.address ?? '')
    .filter(Boolean)
    .join(', ')

// A message as a row of Mail, the same fields as Gmail's.
function row(m: Message, folder: string, account: string, files: string[]) {
  const from = m.from?.emailAddress?.address ?? ''
  const sent = folder === 'Sent Items' || from.toLowerCase() === account.toLowerCase()
  const id = m.internetMessageId || m.id
  return {
    key: id,
    values: {
      From: named(m.from ? [m.from] : []),
      'From address': from,
      To: named(m.toRecipients),
      Cc: named(m.ccRecipients),
      Subject: m.subject ?? '',
      Date: new Date(m.receivedDateTime ?? Date.now()).toISOString(),
      Labels: [folder, ...(m.categories ?? [])].join(', '),
      Thread: m.conversationId ?? '',
      'Message ID': id,
      Direction: sent ? 'sent' : 'received',
      'To addresses': plain(m.toRecipients),
      'Cc addresses': plain(m.ccRecipients),
      Attachments: files.join(', '),
      Unread: m.isRead ? 'no' : 'yes',
      Starred: m.flag?.flagStatus === 'flagged' ? 'yes' : 'no',
      'Outlook ID': m.id,
    },
  }
}

// The names of the files the messages carry (not the pictures in their text), twenty to a batch.
async function fileNames(c: Call, ids: string[]): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>()
  for (let i = 0; i < ids.length; i += 20) {
    const part = ids.slice(i, i + 20)
    const answer = await graph<{
      responses: {
        id: string
        status: number
        body?: { value?: { name?: string; isInline?: boolean }[] }
      }[]
    }>(c, '/$batch', {
      method: 'POST',
      body: {
        requests: part.map((id, n) => ({
          id: String(n),
          method: 'GET',
          url: `/me/messages/${encodeURIComponent(id)}/attachments?$select=name,isInline`,
        })),
      },
    })
    for (const r of answer.responses) {
      const id = part[Number(r.id)]
      if (id && r.status === 200)
        out.set(
          id,
          (r.body?.value ?? []).filter((a) => !a.isInline && a.name).map((a) => a.name as string),
        )
    }
  }
  return out
}

// One folder's messages since its last read (Graph's delta), page after page, and where the next
// read starts.
async function changed(c: Call, folder: string, from: string | undefined) {
  const since = new Date(Date.now() - 90 * DAY).toISOString().replace(/\.\d+Z$/, 'Z')
  let next: string | undefined =
    from ??
    `/me/mailFolders/${folder}/messages/delta?$select=${SELECT}&$filter=${encodeURIComponent(`receivedDateTime ge ${since}`)}`
  const messages: Message[] = []
  const removed: string[] = [] // deleted at Outlook since: Graph's ids
  let delta = ''
  while (next) {
    const page: Page<Message> = await graph<Page<Message>>(c, next, {
      prefer: ['odata.maxpagesize=100'],
    })
    messages.push(...page.value.filter((m) => !m['@removed']))
    removed.push(...page.value.filter((m) => m['@removed']).map((m) => m.id))
    next = page['@odata.nextLink']
    delta = page['@odata.deltaLink'] ?? delta
  }
  return { messages, delta, removed }
}

// The one message with this Message ID in the mailbox, by Graph's own id.
async function find(c: Call, message: string, select: string): Promise<Message> {
  const q = `internetMessageId eq '${message.replace(/'/g, "''")}'`
  const found = await graph<Page<Message>>(
    c,
    `/me/messages?$filter=${encodeURIComponent(q)}&$select=${select}`,
    { prefer: ['outlook.body-content-type="text"'] },
  )
  const m = found.value[0]
  if (!m) throw new Problem('That message is not in this mailbox.', 'gone')
  return m
}

// A message to write: one To and at most one Cc, each an address, as Gmail's.
const Outgoing = {
  to: z.string(),
  cc: z.string().optional(),
  subject: z.string(),
  body: z.string(),
}
type Outgoing = { to: string; cc?: string | undefined; subject: string; body: string }
const recipients = (list: string | undefined) =>
  (list ?? '')
    .split(/[,;]/)
    .map((a) => a.trim())
    .filter(Boolean)
    .map((address) => ({ emailAddress: { address } }))
const message = (m: Outgoing) => ({
  subject: m.subject,
  body: { contentType: 'Text', content: m.body },
  toRecipients: recipients(m.to),
  ...(m.cc ? { ccRecipients: recipients(m.cc) } : {}),
})
const preview = (m: Outgoing & { draft?: string | undefined }) => ({
  words: `${m.draft ? 'Send your draft to' : 'Send an email to'} ${m.to}: “${m.subject}”`,
  detail: `To: ${m.to}${m.cc ? `\nCc: ${m.cc}` : ''}\nSubject: ${m.subject}\n\n${m.body}`,
  yes: 'Send it',
})

interface Me {
  displayName?: string
  mail?: string | null
  userPrincipalName?: string
}

export const outlook: Connector = {
  manifest: {
    name: 'outlook',
    title: 'Outlook',
    can: ['Your Outlook mail', 'Your calendar', 'Your contacts'],
    asks: 'send anything',
    auth: 'oauth',
    oauth: {
      provider: 'microsoft',
      // writing a draft and sending were asked for from 10 Dec: a connection signed in before signs
      // in again once, as renewing its sign-in with them is refused
      scopes: ['User.Read', 'Mail.ReadWrite', 'Mail.Send', 'Calendars.Read', 'Contacts.Read'],
    },
    icon: 'mail',
    account: { label: 'Work address', placeholder: 'you@yourcompany.com' },
    pace: { perMinute: 60 },
    syncEveryMinutes: 10,
    reaches: ['graph.microsoft.com'],
  },
  guide: readFileSync(new URL('../GUIDE.md', import.meta.url), 'utf8'),
  module: 'Mail',
  tables: [
    {
      name: 'Mail',
      // Home's Mail card: how many came in since the person last opened Mail, the newest under it
      home: {
        counts: 'new',
        date: 'Date',
        line: ['From', 'Subject'],
        only: { Direction: 'received' },
      },
      fields: [
        { name: 'From', kind: 'text' },
        { name: 'From address', kind: 'email' },
        { name: 'To', kind: 'text' },
        { name: 'Cc', kind: 'text' },
        { name: 'Subject', kind: 'text' },
        { name: 'Date', kind: 'date' },
        { name: 'Labels', kind: 'text' },
        { name: 'Thread', kind: 'text' },
        { name: 'Message ID', kind: 'text' },
        { name: 'Direction', kind: 'choice', choices: ['sent', 'received'] },
        { name: 'To addresses', kind: 'text' },
        { name: 'Cc addresses', kind: 'text' },
        { name: 'Attachments', kind: 'text' },
        { name: 'Unread', kind: 'choice', choices: ['yes', 'no'] },
        { name: 'Starred', kind: 'choice', choices: ['yes', 'no'] },
        // Graph's own id, so a message Outlook says it deleted is found and marked gone (rules D8)
        { name: 'Outlook ID', kind: 'text' },
      ],
      people: {
        each: 'exchange',
        channel: 'mail',
        at: 'Date',
        from: 'From',
        to: ['To', 'Cc'],
        sent: { field: 'Direction', is: 'sent' },
        about: 'Subject',
      },
    },
    // the calendar and address book every source shares
    EVENTS,
    CONTACTS,
  ],
  tools: {
    events: eventsTool('Outlook calendar', (c, from, to) =>
      events(getter(c), c.host.account, Date.now(), from, to),
    ),
    find: findTool('Outlook contacts', (c) => contacts(getter(c))),
    search: defineTool({
      description:
        'Search the person’s Outlook mail with Microsoft’s search words (from:, to:, subject:, received>=2026-10-01, hasattachments:yes, a phrase). Returns the headers of the matches.',
      input: { query: z.string(), limit: z.number().int().positive().optional() },
      effect: 'read',
      words: ({ query }) =>
        `Searched Outlook for “${query.length > 60 ? `${query.slice(0, 59)}…` : query}”`,
      run: async (c, { query, limit }) =>
        c.call('search', { query, limit }, async () => {
          const found = await graph<Page<Message>>(
            c,
            `/me/messages?$search=${encodeURIComponent(`"${query.replace(/"/g, '\\"')}"`)}&$top=${Math.min(limit ?? 25, 50)}&$select=${SELECT}`,
          )
          return found.value.map((m) => row(m, '', c.host.account, []).values)
        }),
    }),
    read: defineTool({
      description:
        'Read one message in full: its text and the names of its attachments. message is its Message ID.',
      input: { message: z.string() },
      effect: 'read',
      words: () => 'Read an email',
      run: async (c, { message }) =>
        c.call('read', { message }, async () => {
          const m = await find(c, message, `${SELECT},body`)
          const files = m.hasAttachments
            ? (
                await graph<Page<{ name?: string; isInline?: boolean }>>(
                  c,
                  `/me/messages/${encodeURIComponent(m.id)}/attachments?$select=name,isInline`,
                )
              ).value
                .filter((a) => !a.isInline && a.name)
                .map((a) => a.name as string)
            : []
          const v = row(m, '', c.host.account, files).values
          return {
            from: v.From,
            to: v.To,
            subject: v.Subject,
            date: v.Date,
            text: (m.body?.content ?? '').slice(0, 20_000),
            attachments: files,
          }
        }),
    }),
    draft: defineTool({
      description:
        'Save a draft in the person’s Outlook Drafts. It goes to no one. Its draft id is what send takes to send this very draft.',
      input: Outgoing,
      effect: 'write',
      words: (m) => `Saved a draft to ${m.to}`,
      run: async (c, m) =>
        c.call('draft', { to: m.to, subject: m.subject }, async () => {
          const made = await graph<{ id: string }>(c, '/me/messages', {
            method: 'POST',
            body: message(m),
          })
          return { saved: true, to: m.to, subject: m.subject, draft: made.id }
        }),
      undo: {
        kind: 'counter',
        said: 'Revert deletes the draft again.',
        words: (m) => `Deletes the draft to ${m.to}`,
        run: (c, m, result) => {
          const id = (result as { draft?: string } | null)?.draft
          if (!id) throw new Problem(`The draft to ${m.to} has no id to find it by.`, 'gone')
          return c.call('discard', { draft: id }, async () => {
            await graph(c, `/me/messages/${encodeURIComponent(id)}`, { method: 'DELETE' })
            return { discarded: true }
          })
        },
      },
    }),
    send: defineTool({
      description:
        'Send an email from the person’s Outlook. It waits for their yes on a card first. To send a draft saved with draft, give its id as draft and its to, cc, subject and body as saved: that draft goes from Drafts.',
      input: { ...Outgoing, draft: z.string().optional() },
      effect: 'outward',
      undo: 'final',
      preview,
      words: (m) => `${m.draft ? 'Send your draft to' : 'Send an email to'} ${m.to}`,
      run: async (c, m) =>
        c.call(
          'send',
          { to: m.to, subject: m.subject, ...(m.draft ? { draft: m.draft } : {}) },
          async () => {
            if (m.draft)
              await graph(c, `/me/messages/${encodeURIComponent(m.draft)}/send`, { method: 'POST' })
            else
              await graph(c, '/me/sendMail', {
                method: 'POST',
                body: { message: message(m), saveToSentItems: true },
              })
            return { sent: true, to: m.to, subject: m.subject }
          },
        ),
    }),
  },
  // who they signed in as: the account this connection is for, or sign in again as that one
  check: async (c) => {
    const me = await c.call('me', {}, () =>
      graph<Me>(c, '/me?$select=displayName,mail,userPrincipalName'),
    )
    const want = c.host.account.trim().toLowerCase()
    const is = [me.mail, me.userPrincipalName].flatMap((a) => (a ? [a.toLowerCase()] : []))
    if (!is.includes(want))
      throw new Problem(
        `You signed in to Microsoft as ${me.mail ?? me.userPrincipalName}, and this connection is for ${c.host.account}: sign in again as ${c.host.account}.`,
        'sign_in',
      )
  },
  // A message's files, by its Message ID: read only, never marked read or moved.
  files: {
    table: 'Mail',
    field: 'Attachments',
    fetch: async (c, item) => {
      const files = await c.call('files', { message: item }, async () => {
        const m = await find(c, item, 'id')
        const all = await graph<
          Page<{
            '@odata.type'?: string
            name?: string
            contentType?: string
            contentBytes?: string
            isInline?: boolean
          }>
        >(c, `/me/messages/${encodeURIComponent(m.id)}/attachments`)
        // as text, so a recorded answer is plain JSON; a message attached to a message is not a file
        return all.value
          .filter((a) => a['@odata.type'] === '#microsoft.graph.fileAttachment' && a.contentBytes)
          .map((a) => ({
            name: a.name ?? 'unnamed',
            mime: a.contentType ?? 'application/octet-stream',
            base64: a.contentBytes as string,
            inline: !!a.isInline,
          }))
      })
      return files.map(
        (f): ItemFile => ({
          name: f.name,
          mime: f.mime,
          bytes: new Uint8Array(Buffer.from(f.base64, 'base64')),
          inline: f.inline,
        }),
      )
    },
  },
  // what the person keeps in Alpha of its mail, calendar and contacts
  sync: async (c) => {
    const mail = keeps(c, 'Mail') ? await syncMail(c) : { total: 0, added: 0 }
    // the calendar and contacts, when this sign-in may read them: one made before they were asked
    // for still reads mail, and says what it needs
    let more = 0
    let held = 0
    try {
      const read = await c.call('calendar', {}, async () => ({
        events: keeps(c, 'Events') ? await events(getter(c), c.host.account) : [],
        contacts: keeps(c, 'Contacts') ? await contacts(getter(c)) : [],
      }))
      const e = await c.host.land('Events', read.events)
      const p = await c.host.land('Contacts', read.contacts)
      more = e.added + p.added
      held = read.events.length + read.contacts.length
    } catch (err) {
      if (!(err instanceof Problem) || (err.kind !== 'blocked' && err.kind !== 'sign_in')) throw err
      c.host.journal(
        'Outlook’s calendar and contacts were not read: sign in to Microsoft again to let Alpha read them.',
      )
    }
    return { rows: mail.total || held, sawNew: mail.added + more > 0 }
  },
}

const getter =
  (c: Call): Get =>
  (path, prefer) =>
    graph(c, path, prefer ? { prefer } : {})

// Inbox and Sent Items: the first read 90 days back, then what changed since, by the places Graph
// said to ask next (kept as the cursor).
async function syncMail(c: Call): Promise<{ total: number; added: number }> {
  const cursor = c.host.cursor()
  const out = await c.call('sync', { cursor }, async () => {
    const seen = (() => {
      try {
        const v = JSON.parse(cursor ?? '{}') as Record<string, string>
        return v.shape === SHAPE ? v : {}
      } catch {
        return {}
      }
    })()
    const next: Record<string, string> = { shape: SHAPE }
    const rows: ReturnType<typeof row>[] = []
    const gone: string[] = []
    let total = 0
    for (const f of FOLDERS) {
      const { messages, delta, removed } = await changed(c, f.id, seen[f.id])
      gone.push(...removed)
      const names = await fileNames(
        c,
        messages.filter((m) => m.hasAttachments).map((m) => m.id),
      )
      rows.push(...messages.map((m) => row(m, f.name, c.host.account, names.get(m.id) ?? [])))
      if (delta) next[f.id] = delta
      total +=
        (
          await graph<{ totalItemCount?: number }>(
            c,
            `/me/mailFolders/${f.id}?$select=totalItemCount`,
          )
        ).totalItemCount ?? 0
    }
    return { rows, next: JSON.stringify(next), total, gone }
  })
  const landed = await c.host.land('Mail', out.rows)
  // a message deleted at Outlook is kept here, marked gone (rules D8)
  if (out.gone.length) await c.host.gone?.('Mail', [...new Set(out.gone)], { by: 'Outlook ID' })
  c.host.setCursor(out.next)
  return { total: out.total, added: landed.added }
}

export const connector = outlook
