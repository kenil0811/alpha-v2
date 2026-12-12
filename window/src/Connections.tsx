// Settings › Connections (Kenil, 12 Dec): everything Alpha can reach, one list of what is connected
// and one of what could be, every app the same line and the same steps to connect, whatever is
// behind it (connect/apps.ts). A click on one opens it beside the page. Nothing here speaks of
// copying: what is kept in sync is on Settings › Workflows. Connecting is the person's own act: what
// they type goes to the Keychain, never to the model.
import { useEffect, useRef, useState } from 'react'
import { AppLogo } from './connect/AppLogo.tsx'
import { connectedApps, connectionHref, found, type Offered, offeredApps } from './connect/apps.ts'
import { ConnectedApp } from './connect/ConnectedApp.tsx'
import { useAsk, useConnections } from './connect/views.tsx'
import { openLink, splitBeside } from './opened.ts'
import { cn } from './ui/cn.ts'
import { cutTip } from './ui/cut-tip.ts'
import { Failed } from './ui/failed.tsx'
import { SearchBox } from './ui/field.tsx'
import { FRAME } from './ui/frame.tsx'
import { List } from './ui/list.tsx'
import { Section } from './ui/section.tsx'
import { Waiting } from './ui/waiting.tsx'

// The tile that connects an app, by its connector's name.
const holds = (o: Offered, name: string): boolean => {
  const { offer } = o
  if (offer.kind === 'app') return offer.connector.name === name
  if (offer.kind === 'google') return name === 'google' || name === 'gmail'
  if (offer.kind === 'microsoft') return name === 'outlook'
  return offer.kind === 'mail' && offer.connectors.some((m) => m.name === name)
}

export function Connections({
  open: asking,
  version,
}: {
  open: string | null // a connector asked for by its name (a module's setup, a card)
  version: number
}) {
  const { views, failed, again } = useConnections(version)
  const { ask, shown } = useAsk(views, again)
  const [words, setWords] = useState('')
  const offered = views ? offeredApps(views) : []
  // asked for one by its connector's name: what is there opens, else its pop-up, once
  const answered = useRef<string | null>(null)
  useEffect(() => {
    if (!views || !asking || answered.current === asking) return
    answered.current = asking
    const c = views.connectors.connectors.find((x) => x.name === asking)
    // a folder, a Mac's calendar: the computer's
    const onPc = c && (c.auth === 'path' || c.auth === 'system' || c.onComputer)
    const there = connectedApps(views).find((a) =>
      onPc ? !!a.computer && a.computer.here === !c.onComputer : a.connection?.connector === asking,
    )
    const app = offered.find((o) => (onPc ? o.offer.kind === 'computer' : holds(o, asking)))
    if (there) openLink(connectionHref(there))
    else if (app) ask({ app })
  })

  if (!views) return failed ? <Failed words={failed} onRetry={again} /> : <Waiting />
  const connected = connectedApps(views)
  const { opened } = splitBeside(window.location.hash)
  const beside = opened?.kind === 'connection' ? `#/connection/${opened.id}` : null
  const hits = found(offered, words)
  return (
    <>
      <Section title="Connections">
        {connected.length > 0 && (
          <List>
            {connected.map((a) => (
              <ConnectedApp
                key={a.key}
                app={a}
                opened={beside === connectionHref(a)}
                views={views}
                onAsk={ask}
                onChange={again}
              />
            ))}
          </List>
        )}
      </Section>
      <Section
        title={connected.length ? 'Connect another' : 'Connect your first app'}
        action={<SearchBox words={words} onWords={setWords} label="Search, or type a website" />}
      >
        <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-3">
          {hits.map((o) => (
            <button
              key={o.key}
              type="button"
              onClick={() => ask({ app: o })}
              className={cn(
                FRAME,
                'press flex min-w-0 items-center gap-3 px-3.5 py-3 text-left hover:border-accent-line',
              )}
            >
              <AppLogo app={o} />
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium text-base text-ink">{o.name}</span>
                <span className="truncate text-ink-3 text-sm" {...cutTip(o.sub)}>
                  {o.sub}
                </span>
              </span>
            </button>
          ))}
        </div>
        {!hits.length && <p className="text-ink-3 text-md">None by that name. Type its website.</p>}
        {views.connectors.failed.map((f) => (
          <p key={f.folder} className="text-bad text-md">
            The connection added from {f.folder.split('/').pop()} didn’t load: {f.why}.
          </p>
        ))}
      </Section>
      {shown}
    </>
  )
}
