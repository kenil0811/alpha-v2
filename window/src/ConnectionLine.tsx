// One connection on its computer's page: a folder, its Calendar or its Contacts. Its state, a problem
// in words when it has one, a folder's Sync; who set it up, where it is kept and what it may reach
// under Details in its ⋮.
import type { ConnectionView } from '@alpha/core/api'
import { CalendarDays, Folder, Info, Plug, Unplug, UserRound } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { api } from './api.ts'
import { Reach } from './Reach.tsx'
import { signInWith } from './SignInApps.tsx'
import { Refusal, useAct } from './ui/act.tsx'
import { Button } from './ui/button.tsx'
import { cn } from './ui/cn.ts'
import { cutTip } from './ui/cut-tip.ts'
import { Confirm } from './ui/dialog.tsx'
import { Row, Tile } from './ui/list.tsx'
import { More } from './ui/more.tsx'
import { Pill, type Tone } from './ui/pill.tsx'
import { MenuItem } from './ui/popover.tsx'
import { UpdateNow } from './ui/update-now.tsx'

const STATE: Record<ConnectionView['state'], [string, Tone]> = {
  connected: ['Connected', 'good'],
  needs_sign_in: ['Needs you to sign in', 'warn'],
  broken: ['Not working', 'bad'],
  paused: ['Paused', 'neutral'],
  waiting: ['Waiting on your side', 'warn'],
}

const WORDS: Partial<Record<Tone, string>> = { bad: 'text-bad', warn: 'text-warn' }

const ROW_ICONS: Record<string, ReactNode> = {
  folder: <Folder className="size-4" />,
  calendar: <CalendarDays className="size-4" />,
  contacts: <UserRound className="size-4" />,
}
const isPath = (account: string) => /^([/~]|[A-Za-z]:\\|\\\\)/.test(account)

// A folder goes by its own name, its path under it; the rest by their names.
export function ConnectionLine({
  connection: k,
  onChange,
}: {
  connection: ConnectionView
  onChange: () => void
}) {
  const { busy, problem, act } = useAct(onChange)
  const [leaving, setLeaving] = useState(false)
  // who set it up, where it is kept and what it may reach: under Details, out of the way (his
  // word, 16 Nov); a refused host and a problem always show, since they ask for something
  const [details, setDetails] = useState(false)
  // a connection on a computer that is away says so in its pill, not in a line of its own
  const away = k.computer && !k.computer.online && k.state === 'connected'
  const [state, tone]: [string, Tone] = away ? ['Offline', 'warn'] : STATE[k.state]
  const read = () => act(() => api.post(`/api/connections/${k.id}/sync`))
  // a problem in its state's colour, one line, whole under Details and on hover; it takes the
  // place of when it was last read, so a tile with a problem is no taller than one without; a
  // computer away says so in its pill alone
  const trouble =
    k.health && !away ? (
      <p
        className={cn(
          'min-w-0 text-sm',
          WORDS[tone] ?? 'text-ink-2',
          details ? 'break-words' : 'truncate',
        )}
        {...cutTip(k.health)}
      >
        {k.health}
      </p>
    ) : null
  const body = (
    <>
      {(details || k.refused.length > 0 || k.leftOut > 0) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-ink-3 text-sm">
          {details && <span>Set up by {k.owner}</span>}
          {k.leftOut > 0 && <span>Left out {k.leftOut} on the never-use list</span>}
          {details &&
            k.tables.map((t) => (
              <span key={t.id}>
                Kept in{' '}
                <a className="text-accent underline underline-offset-3" href={`#/table/${t.id}`}>
                  {t.name}
                </a>
                {' · '}
                <button
                  type="button"
                  className="underline underline-offset-3"
                  disabled={busy}
                  onClick={() =>
                    act(() => api.post(`/api/tables/${t.id}/sidebar`, { shown: t.hidden }))
                  }
                >
                  {t.hidden ? 'Keep in sidebar' : 'Take out of sidebar'}
                </button>
              </span>
            ))}
          <Reach connection={k} busy={busy} act={act} />
        </div>
      )}
    </>
  )
  const main = k.settings ? (
    // the one switch macOS keeps outside Alpha: System Settings opened at its pane
    <>
      <UpdateNow label="Sync" at={k.lastSyncAt} busy={busy} onClick={read} words={!trouble} />
      <Button
        size="sm"
        variant="primary"
        disabled={busy}
        onClick={() => act(() => api.post('/api/setup/settings', { pane: k.settings }))}
      >
        Open System Settings
      </Button>
    </>
  ) : k.state === 'needs_sign_in' ? (
    <Button
      size="sm"
      variant="primary"
      onClick={() => {
        // a site read as the person opens in Chrome; a provider's sign-in opens its own page in
        // the browser; a password goes in Alpha's own form
        if (k.inBrowser) void act(() => api.post(`/api/connections/${k.id}/sign-in`))
        else if (k.signsInWith) void act(() => signInWith(k.id))
        else window.location.hash = `#/settings/connections?connect=${k.connector}`
      }}
    >
      {k.inBrowser
        ? 'Sign in with Chrome'
        : k.signsInWith
          ? `Sign in with ${k.signsInWith}`
          : 'Sign in'}
    </Button>
  ) : k.state === 'waiting' ? (
    <Button size="sm" disabled={busy} onClick={read}>
      Try again
    </Button>
  ) : k.connector === 'folder' ? (
    <UpdateNow label="Sync" at={k.lastSyncAt} busy={busy} onClick={read} words={!trouble} />
  ) : null
  const menu = (
    <More label={`More for ${k.account}`} disabled={busy}>
      {(close) => (
        <>
          <MenuItem
            onClick={() => {
              close()
              setDetails(!details)
            }}
          >
            <Info className="size-3.5" />
            {details ? 'Fewer details' : 'Details'}
          </MenuItem>
          <MenuItem
            danger
            onClick={() => {
              close()
              setLeaving(true)
            }}
          >
            <Unplug className="size-3.5" />
            Disconnect
          </MenuItem>
        </>
      )}
    </More>
  )
  // Disconnect asks first, naming what goes (item 28, 25 Oct)
  const confirm = (
    <Confirm
      open={leaving}
      title={`Disconnect ${k.title}?`}
      yes="Disconnect"
      busy={busy}
      done={{
        words: `${k.title} is disconnected. Connect it again from`,
        where: { label: 'Connections', href: '#/settings/connections' },
      }}
      onClose={() => setLeaving(false)}
      onYes={() => {
        setLeaving(false)
        return act(() => api.delete(`/api/connections/${k.id}`))
      }}
    >
      Alpha stops reading {k.account}. What it read stays, and connecting again starts from scratch.
    </Confirm>
  )
  return (
    <Row
      lead={<Tile>{ROW_ICONS[k.connector] ?? <Plug className="size-4" />}</Tile>}
      title={
        isPath(k.account) ? (k.account.split(/[\\/]/).filter(Boolean).at(-1) ?? k.account) : k.title
      }
      sub={
        <span className="flex flex-col gap-1">
          {isPath(k.account) && (
            <span className="truncate" {...cutTip(k.account)}>
              {k.account}
            </span>
          )}
          {trouble}
          {body}
        </span>
      }
      actions={
        <>
          <Pill tone={tone}>{state}</Pill>
          {main}
          <Refusal words={problem} />
          {menu}
        </>
      }
    >
      {confirm}
    </Row>
  )
}
