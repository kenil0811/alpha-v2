// Settings › Connections › Your computers: each computer of the person's own that lends Alpha
// a folder through the Bridge, connected now or when it was last seen, with what it lends. Add
// shows three plain steps for the computer being added, a new one-time pairing link each time it
// is pressed (U5); the folder is lent on the computer itself, never named here.
import type { BridgeDownload, ComputersView, ComputerView } from '@alpha/core/api'
import { ChevronRight, Download, Laptop, Plus } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { api, wordsOf } from './api.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Button } from './ui/button.tsx'
import { CodeLine } from './ui/code-line.tsx'
import { Frame } from './ui/frame.tsx'
import { List, Row, Tile } from './ui/list.tsx'
import { Pill, type Tone } from './ui/pill.tsx'
import { Section } from './ui/section.tsx'
import { updatedWords } from './ui/update-now.tsx'

// The download for the computer this window is on, first.
export const mine = (d: BridgeDownload) =>
  /Windows/.test(navigator.userAgent)
    ? d.platform.startsWith('win')
    : d.platform.startsWith('darwin')

export function Computers({ version }: { version: number }) {
  const [view, setView] = useState<ComputersView | null>(null)
  const [made, setMade] = useState<{ link: string; open: string; until: string } | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const load = () =>
    void api.get<ComputersView>('/api/computers').then(setView, (e) => setFailed(wordsOf(e)))
  const { busy, problem, act } = useAct(load)
  // read again whenever the world changes (a computer coming or going)
  useEffect(load, [version])
  if (!view) return <Refusal words={failed} />
  const downloads = [...view.downloads].sort((a, b) => Number(mine(b)) - Number(mine(a)))
  const add = () =>
    act(async () => {
      setMade(await api.post<{ link: string; open: string; until: string }>('/api/computers/link'))
    })
  return (
    <Section
      title="Your computers"
      about="A computer of your own lends Alpha a folder through Alpha Bridge, a small app you install there. Alpha reads it only while the computer is on and the app is not paused."
      action={
        <Button size="sm" busy={busy} disabled={busy} onClick={add}>
          <Plus className="size-3.5" />
          Add
        </Button>
      }
    >
      {view.computers.length > 0 && (
        <List>
          {view.computers.map((c) => (
            <ComputerLine key={c.id} computer={c} />
          ))}
        </List>
      )}
      {made && <Install link={made.link} open={made.open} downloads={downloads} />}
      <Refusal words={problem} />
    </Section>
  )
}

// The way to pair or lend by hand, folded under its plain step (U5): opened only by whoever needs it.
function ByHand({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="group/h mt-1">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 text-ink-3 text-sm hover:text-ink [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-3.5 transition-transform group-open/h:rotate-90" />
        {label}
      </summary>
      <div className="mt-1.5 flex flex-col gap-1.5">{children}</div>
    </details>
  )
}

// On the computer being added, three plain steps: install Alpha Bridge, pair it, lend a folder.
// The link, a Terminal's or PowerShell's commands, are in a fold under the step they belong to.
export function Install({
  link,
  open,
  downloads,
}: {
  link: string
  open: string
  downloads: BridgeDownload[]
}) {
  // an installer opens the link itself; the zip alone pairs in a terminal
  const app = downloads.some((d) => d.kind === 'installer')
  return (
    <Frame className="flex flex-col gap-2.5 text-ink-2 text-md">
      <p>On the computer you are adding:</p>
      <ol className="flex list-decimal flex-col gap-1.5 pl-5">
        <li>
          {downloads.length ? (
            <span className="inline-flex flex-wrap items-center gap-2">
              {app ? 'Install Alpha Bridge:' : 'Download Alpha Bridge and unzip it:'}
              {downloads.map((d) => (
                <a
                  key={d.platform}
                  href={d.url}
                  className="inline-flex items-center gap-1 text-accent underline underline-offset-3"
                >
                  <Download className="size-3.5" />
                  {d.title}
                </a>
              ))}
            </span>
          ) : (
            'Alpha Bridge’s download is not on this Alpha yet.'
          )}
        </li>
        <li>
          {app ? (
            <span className="inline-flex flex-wrap items-center gap-2">
              Pair it:
              <a href={open}>
                <Button size="sm">Open in Alpha Bridge</Button>
              </a>
            </span>
          ) : (
            'Pair it.'
          )}
          <ByHand label={app ? 'Pair with the link instead' : 'Pair it in Terminal or PowerShell'}>
            <p data-step>
              {app
                ? 'Copy this link and choose Pair with the link I copied in Alpha Bridge’s menu.'
                : 'In Terminal (Mac) or PowerShell (Windows), in the unzipped folder, run this.'}{' '}
              It works once, for 15 minutes, and you will not see it again.
            </p>
            <CodeLine text={app ? link : `./alpha-bridge pair "${link}"`} />
          </ByHand>
        </li>
        <li>
          {app
            ? 'Lend a folder from Alpha Bridge’s menu, or with Lend a folder on its row here.'
            : 'Lend a folder, then leave Alpha Bridge going.'}
          {!app && (
            <ByHand label="Lend it in Terminal or PowerShell">
              <p data-step>Lend a folder with this and its path, then leave the second going.</p>
              <CodeLine text="./alpha-bridge lend" />
              <CodeLine text="./alpha-bridge run" />
            </ByHand>
          )}
        </li>
      </ol>
    </Frame>
  )
}

// How a computer stands, in a word and its tone: the pill on its row and its page.
export function computerState(c: ComputerView): [string, Tone] {
  if (c.here) return ['This computer', 'neutral']
  if (!c.online) return ['Offline', 'neutral']
  return c.paused ? ['Paused', 'warn'] : ['Online', 'good']
}

// What a computer lends, in a few words: "2 folders, Calendar and Contacts".
export function lendsWords(c: ComputerView): string {
  const lent = c.lends.filter((l) => l.state !== 'paused')
  const folders = lent.filter((l) => l.connector === 'folder').length
  const parts = [
    ...(folders ? [`${folders} folder${folders === 1 ? '' : 's'}`] : []),
    ...lent.filter((l) => l.connector !== 'folder').map((l) => l.title),
    ...(c.sites.length ? [`${c.sites.length} site${c.sites.length === 1 ? '' : 's'}`] : []),
  ]
  if (!parts.length) return '' // an empty place says nothing (T5)
  const last = parts.pop()
  return parts.length ? `${parts.join(', ')} and ${last}` : (last ?? '')
}

// A computer as one short row: its name, what it lends, how it stands; a click opens its page.
function ComputerLine({ computer: c }: { computer: ComputerView }) {
  const [state, tone] = computerState(c)
  const seen = !c.online && c.lastSeenAt ? ` · Last seen ${updatedWords(c.lastSeenAt)}` : ''
  return (
    <Row
      className="relative hover:bg-canvas"
      lead={
        <Tile>
          <Laptop className="size-4" />
        </Tile>
      }
      title={
        <a href={`#/computer/${c.id}`} className="after:absolute after:inset-0">
          {c.name}
        </a>
      }
      sub={`${lendsWords(c)}${seen}`}
      actions={
        <>
          {!c.here && <Pill tone={tone}>{state}</Pill>}
          <ChevronRight className="size-4 text-ink-3" />
        </>
      }
    />
  )
}
