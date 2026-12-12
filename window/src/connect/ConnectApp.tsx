// Connecting anything (Kenil, 12 Dec): one pop-up with the same steps for every app. What Alpha will
// be able to reach, then signing in, then done. How an app is reached (a provider's sign-in page, a
// password, its site in Chrome, the person's own computer) is never a choice, only what the next
// step asks. Connecting copies nothing into Alpha (docs/rules.md, D22).
import type { BridgeDownload, ConnectorView } from '@alpha/core/api'
import { CircleCheck, Download } from 'lucide-react'
import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { Steps } from '../AccountLines.tsx'
import { api } from '../api.ts'
import { mine } from '../Computers.tsx'
import { AppSetup, signInWith } from '../SignInApps.tsx'
import { useSiteSignIn } from '../Sites.tsx'
import { Refusal, useAct } from '../ui/act.tsx'
import { Busy } from '../ui/busy.tsx'
import { Button } from '../ui/button.tsx'
import { CodeLine } from '../ui/code-line.tsx'
import { Confirm, Dialog } from '../ui/dialog.tsx'
import { Field, SecretField } from '../ui/field.tsx'
import { Fold } from '../ui/fold.tsx'
import { Segmented } from '../ui/segmented.tsx'
import { AppLogo } from './AppLogo.tsx'
import { type Offer, type Offered, onSite, reachOf, type Views } from './apps.ts'
import { ComputerSwitches } from './ComputerSwitches.tsx'
import { WillReach } from './WillReach.tsx'

export interface Asked {
  app: Pick<Offered, 'name' | 'picture' | 'tone' | 'offer'>
  account?: string | undefined // the address it is for, when it is known
  waiting?: { connection: string; on: string | null } // its sign-in is open already
  next?: Asked // what was being connected when this was found to come first
}

interface Props {
  asked: Asked
  views: Views
  onAsk: (a: Asked) => void
  onChange: () => void // read what is connected again
  onClose: () => void
}

export function ConnectApp(p: Props) {
  const { offer } = p.asked.app
  // what is connected is read again while a sign-in is under way elsewhere
  const again = useRef(p.onChange)
  again.current = p.onChange
  useEffect(() => {
    const t = setInterval(() => again.current(), 2000)
    return () => clearInterval(t)
  }, [])
  if (offer.kind === 'computer') return <ConnectComputer {...p} />
  if (offer.kind === 'site') return <ConnectSite {...p} address={offer.address} />
  return <ConnectAccount {...p} offer={offer} />
}

// The pop-up itself, every step of every app in the same one.
function Box({
  asked: { app },
  title = `Connect ${app.name}`,
  wide = false,
  actions,
  onClose,
  children,
}: {
  asked: Asked
  title?: string | undefined
  wide?: boolean
  actions?: ReactNode
  onClose: () => void
  children: ReactNode
}) {
  return (
    <Dialog
      open
      title={title}
      lead={<AppLogo app={app} />}
      wide={wide}
      onClose={onClose}
      actions={actions}
    >
      <div className="flex flex-col gap-3">{children}</div>
    </Dialog>
  )
}

// Connected: what it means, or for a computer what to switch on there.
function Done({
  asked,
  title = `${asked.app.name} is connected`,
  onAsk,
  onClose,
  other,
  children,
}: Pick<Props, 'asked' | 'onAsk' | 'onClose'> & {
  title?: string
  other?: ReactNode
  children?: ReactNode // what comes next there, in place of what connecting means
}) {
  const { next } = asked
  return (
    <Box
      asked={asked}
      title={title}
      onClose={onClose}
      actions={
        <>
          {other}
          <Button variant="primary" data-first onClick={() => (next ? onAsk(next) : onClose())}>
            {next ? `Continue to ${next.app.name}` : 'Done'}
          </Button>
        </>
      }
    >
      {children ?? (
        <p className="flex items-start gap-2">
          <CircleCheck className="mt-0.5 size-4 shrink-0 text-good" />
          Your agents can use it now. Nothing is copied into Alpha unless you ask.
        </p>
      )}
    </Box>
  )
}

// An account of the person's: what it reaches and who they are there, then their sign-in.
function ConnectAccount({
  asked,
  views: v,
  onAsk,
  onChange,
  onClose,
  offer,
}: Props & { offer: Exclude<Offer, { kind: 'computer' | 'site' }> }) {
  const { connectors, signInApps } = v.connectors
  const find = (name: string) => connectors.find((c) => c.name === name)
  const appOf = (provider: string) => signInApps.find((a) => a.provider === provider)
  const [which, setWhich] = useState(0)
  const [settingUp, setSettingUp] = useState(false)
  const google = v.accounts?.google
  const c: ConnectorView | undefined =
    offer.kind === 'app'
      ? // as it is now: a computer connected since may be what it waited on
        (find(offer.connector.name) ?? offer.connector)
      : offer.kind === 'mail'
        ? offer.connectors[which]
        : offer.kind === 'microsoft'
          ? find('outlook')
          : // Google's calendar and contacts need the firm's sign-in app; its mail does not
            find(google?.ready || !google?.mail ? 'google' : 'gmail')
  const [account, setAccount] = useState(asked.account ?? '')
  const [secret, setSecret] = useState('')
  const [waiting, setWaiting] = useState(asked.waiting ?? null)
  const [done, setDone] = useState(false)
  const { busy, problem, act } = useAct(onChange)
  const form = useId()
  if (!c) return null

  const k = waiting && v.connectors.connections.find((x) => x.id === waiting.connection)
  const more = offer.kind === 'google' && c.name === 'gmail' && v.accounts?.owner
  const firm = c.signsInWith ? appOf(c.signsInWith.provider) : more ? appOf('google') : undefined
  const typed = c.auth === 'secret' || c.auth === 'oauth' // an address to give
  const head = { asked, onClose }

  if (done || k?.state === 'connected') {
    // a Google account's mail has a password of its own
    const mail = c.name === 'google' && google?.mail ? find('gmail') : undefined
    const add = () =>
      mail &&
      onAsk({
        ...asked,
        app: { ...asked.app, offer: { kind: 'app', connector: mail } },
        account: k?.account ?? account,
      })
    return (
      <Done
        asked={asked}
        onAsk={onAsk}
        onClose={onClose}
        other={mail && <Button onClick={add}>Add its mail too</Button>}
      />
    )
  }
  if (waiting) {
    const on = waiting.on ? ` on ${waiting.on}` : ''
    return (
      <Box
        {...head}
        actions={
          <Button
            busy={busy}
            onClick={() =>
              void act(async () => {
                const { on } = await signInWith(waiting.connection)
                setWaiting({ ...waiting, on })
              })
            }
          >
            Reopen it
          </Button>
        }
      >
        <p data-step>
          {c.auth === 'browser'
            ? `${c.title} opened in its own Chrome window${on}. Sign in there, then quit that Chrome (⌘Q on a Mac; on Windows, close its window).`
            : `Sign in to ${c.signsInWith?.title ?? c.title} in the window that just opened.`}
        </p>
        <Busy>Waiting for you to sign in</Busy>
        {/* what stopped it, when something other than the sign-in did */}
        {k && k.state !== 'needs_sign_in' && <Refusal words={k.health} />}
        <Refusal words={problem} />
      </Box>
    )
  }
  if (c.needsComputer && v.computers?.downloads.length)
    return (
      <Box
        {...head}
        actions={
          <Button
            variant="primary"
            data-first
            onClick={() =>
              onAsk({
                app: {
                  name: 'your Mac or PC',
                  picture: 'computer',
                  tone: 4,
                  offer: { kind: 'computer' },
                },
                next: asked,
              })
            }
          >
            Connect your Mac or PC
          </Button>
        }
      >
        <p data-step>
          {c.title} opens on your own computer, so connect that first. It takes a minute, once.
        </p>
      </Box>
    )
  if (firm && (settingUp || (c.signsInWith && !firm.set)))
    return (
      <Box {...head} wide={!!v.accounts?.owner}>
        {v.accounts?.owner ? (
          <>
            <p data-step>{firm.title} needs one setup for your whole firm. It is done once.</p>
            <AppSetup
              app={firm}
              onSaved={() => {
                setSettingUp(false)
                onChange()
              }}
              onCancel={settingUp ? () => setSettingUp(false) : undefined}
            />
          </>
        ) : (
          <p data-step>
            {firm.title} needs one setup for your whole firm first. Ask{' '}
            {v.accounts?.ownerName ?? 'the owner'} to do it.
          </p>
        )}
      </Box>
    )

  const connect = (e: FormEvent) => {
    e.preventDefault()
    void act(async () => {
      const made = await api.post<{ id: string; state: string }>('/api/connections', {
        connector: c.name,
        account: typed
          ? account.trim()
          : (c.account.placeholder ?? (c.auth === 'system' ? c.account.label : c.title)),
        ...(c.secret ? { secret } : {}),
      })
      setSecret('')
      if (made.state === 'connected') return setDone(true)
      const signs = c.auth === 'browser' || c.auth === 'oauth'
      const { on } = signs ? await signInWith(made.id) : { on: null }
      setWaiting({ connection: made.id, on })
    })
  }
  return (
    <Box
      {...head}
      actions={
        <Button
          type="submit"
          form={form}
          variant="primary"
          data-first
          busy={busy}
          disabled={(typed && !account.trim()) || (!!c.secret && !secret.trim())}
        >
          {c.auth === 'secret' ? 'Connect' : 'Continue'}
        </Button>
      }
    >
      {offer.kind === 'mail' && offer.connectors.length > 1 && (
        <Segmented
          label="Which mail"
          value={String(which)}
          options={offer.connectors.map((m, i) => ({ value: String(i), label: m.title }))}
          onChange={(x) => setWhich(Number(x))}
        />
      )}
      <WillReach {...reachOf(c)} />
      {c.name === 'gmail' && v.accounts && <Steps steps={v.accounts.appPassword} />}
      <form id={form} onSubmit={connect} className="flex flex-col gap-3 empty:hidden">
        {typed && (
          <label className="flex flex-col gap-1" htmlFor={`${form}-account`}>
            {c.account.label}
            <Field
              id={`${form}-account`}
              value={account}
              placeholder={c.account.placeholder}
              onChange={(e) => setAccount(e.target.value)}
              autoComplete="username"
            />
          </label>
        )}
        {c.secret && (
          <label className="flex flex-col gap-1" htmlFor={`${form}-secret`}>
            {c.secret.label}
            <SecretField
              id={`${form}-secret`}
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
            />
            {c.name !== 'gmail' && c.secret.help && (
              <span className="text-ink-3 text-sm">{c.secret.help}</span>
            )}
          </label>
        )}
      </form>
      {more && firm && !firm.set && (
        <Button size="sm" variant="ghost" className="self-start" onClick={() => setSettingUp(true)}>
          Its calendar and contacts too
        </Button>
      )}
      <Refusal words={problem} />
      {v.connectors.added.includes(c.name) && <RemoveApp connector={c} onGone={onClose} />}
    </Box>
  )
}

// An app the person added to Alpha themselves, with nothing connected: it can go again.
function RemoveApp({ connector: c, onGone }: { connector: ConnectorView; onGone: () => void }) {
  const [asking, setAsking] = useState(false)
  const { busy, problem, act } = useAct()
  return (
    <>
      <Button size="sm" variant="ghost" className="self-start" onClick={() => setAsking(true)}>
        Delete this app from Alpha
      </Button>
      <Refusal words={problem} />
      <Confirm
        open={asking}
        title={`Delete ${c.title}?`}
        yes="Delete"
        busy={busy}
        done={{ words: `${c.title} is deleted.` }}
        onClose={() => setAsking(false)}
        onYes={async () => {
          const ok = await act(() => api.delete(`/api/connectors/${c.name}`))
          setAsking(false)
          if (ok) onGone()
          return ok
        }}
      >
        The app you added goes, with its files. It can’t be brought back.
      </Confirm>
    </>
  )
}

// A website: signed in to by the person themselves, in their Chrome or a live picture of the
// server's browser.
function ConnectSite({
  asked,
  views: v,
  onAsk,
  onChange,
  onClose,
  address: given,
}: Props & { address: string | undefined }) {
  const [address, setAddress] = useState(given ?? '')
  // signed in since this opened: the site is there with another time than it had
  const [had] = useState(() => new Map(v.sites.map((s) => [s.site, s.at])))
  const [open, setOpen] = useState<{ site: string } | null>(null)
  const { busy, problem, act } = useAct(onChange)
  const site = useSiteSignIn(onChange)
  const form = useId()
  const url = address.trim()
  if (open && v.sites.some((s) => s.site === open.site && s.at !== had.get(s.site)))
    return (
      <Done asked={asked} title={`${open.site} is connected`} onAsk={onAsk} onClose={onClose} />
    )
  const go = () =>
    void act(async () => {
      setOpen({ site: await site.signIn(/^https?:\/\//.test(url) ? url : `https://${url}`) })
    })
  return (
    <Box
      asked={asked}
      title={`Connect ${open?.site ?? given ?? 'a website'}`}
      onClose={onClose}
      actions={
        open ? (
          <Button busy={busy} onClick={go}>
            Reopen it
          </Button>
        ) : (
          <Button
            type="submit"
            form={form}
            variant="primary"
            data-first
            busy={busy}
            disabled={!url}
          >
            Continue
          </Button>
        )
      }
    >
      {open ? (
        <>
          {site.shown}
          <Busy>Waiting for you to sign in</Busy>
        </>
      ) : (
        <>
          <WillReach {...onSite('the website')}>
            You type your password on the site itself: Alpha never sees it.
          </WillReach>
          <form
            id={form}
            onSubmit={(e) => {
              e.preventDefault()
              go()
            }}
          >
            {!given && (
              <label className="flex flex-col gap-1" htmlFor={`${form}-site`}>
                Website
                <Field
                  id={`${form}-site`}
                  value={address}
                  placeholder="example.com"
                  onChange={(e) => setAddress(e.target.value)}
                  autoComplete="url"
                />
              </label>
            )}
          </form>
        </>
      )}
      <Refusal words={problem} />
    </Box>
  )
}

// The person's own computer, through Alpha Bridge: installed and paired, then what it may lend.
function ConnectComputer({ asked, views: v, onAsk, onChange, onClose }: Props) {
  const all = v.computers?.computers ?? []
  // paired since this opened: a computer not there before, or one paired again
  const [had] = useState(() => new Map(all.map((c) => [c.id, c.pairedAt])))
  const [made, setMade] = useState<{ link: string; open: string } | null>(null)
  const { busy, problem, act } = useAct(onChange)
  const pc = all.find(
    (c) => !c.here && c.online && (!had.has(c.id) || c.pairedAt !== had.get(c.id)),
  )
  if (pc)
    return (
      <Done asked={asked} title={`${pc.name} is connected`} onAsk={onAsk} onClose={onClose}>
        <p data-step>Switch on what Alpha may reach there. You can change it any time.</p>
        <ComputerSwitches computer={pc} views={v} onChange={onChange} />
      </Done>
    )
  const downloads = [...(v.computers?.downloads ?? [])].sort(
    (a, b) => Number(mine(b)) - Number(mine(a)),
  )
  const start = () =>
    void act(async () => {
      setMade(await api.post<{ link: string; open: string }>('/api/computers/link'))
    })
  return (
    <Box
      asked={asked}
      title="Connect your Mac or PC"
      onClose={onClose}
      actions={
        !made && (
          <Button variant="primary" data-first busy={busy} onClick={start}>
            Continue
          </Button>
        )
      }
    >
      {made ? (
        <>
          <Pair link={made.link} open={made.open} downloads={downloads} />
          <Busy>Waiting for your computer</Busy>
        </>
      ) : (
        <WillReach
          can={['Only what you switch on: its calendar, contacts, folders, the sites you visit']}
        >
          Through Alpha Bridge, a small app on that computer. It reads only while the computer is
          on.
        </WillReach>
      )}
      <Refusal words={problem} />
    </Box>
  )
}

// Two steps on the computer being connected: the small app, and the press that opens it. The link
// is for another computer than this one, or a browser that does not open apps.
function Pair({
  link,
  open,
  downloads,
}: {
  link: string
  open: string
  downloads: BridgeDownload[]
}) {
  const step = (n: number, words: string, children: ReactNode) => (
    <li className="flex gap-3">
      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-accent-soft text-accent text-xs">
        {n}
      </span>
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
        {words}
        {children}
      </span>
    </li>
  )
  return (
    <>
      <ol className="flex flex-col gap-3">
        {step(
          1,
          'Get Alpha Bridge on the computer and open it.',
          <span className="flex flex-wrap gap-2">
            {downloads.map((d) => (
              <a key={d.platform} href={d.url}>
                <Button size="sm">
                  <Download className="size-3.5" />
                  {d.title}
                </Button>
              </a>
            ))}
          </span>,
        )}
        {step(
          2,
          'Then press this there.',
          <a href={open}>
            <Button size="sm" variant="primary">
              Connect this computer
            </Button>
          </a>,
        )}
      </ol>
      <Fold className="text-sm" summary="It is another computer, or nothing opened">
        <div className="mt-1.5 flex flex-col gap-1.5">
          <p data-step>
            Copy this link there, then choose Pair with the link I copied in Alpha Bridge’s menu. It
            works once, for 15 minutes.
          </p>
          <CodeLine text={link} />
        </div>
      </Fold>
    </>
  )
}
