// Set up Alpha's form for connecting an account, and the pictures a connector can ask for. What is
// typed goes to the Keychain, never to the model.
import type { ConnectorView } from '@alpha/core/api'
import { CalendarDays, Folder, Mail, Network, Plug, UserRound } from 'lucide-react'
import { type FormEvent, type ReactNode, useState } from 'react'
import { api, Problem } from './api.ts'
import { signInWith } from './SignInApps.tsx'
import { useAct } from './ui/act.tsx'
import { Button } from './ui/button.tsx'
import { Field, SecretField } from './ui/field.tsx'
import { Foot } from './ui/foot.tsx'

// The pictures a connector can ask for (its manifest's icon).
export const ICONS: Record<ConnectorView['icon'], ReactNode> = {
  mail: <Mail className="size-4" />,
  calendar: <CalendarDays className="size-4" />,
  people: <UserRound className="size-4" />,
  network: <Network className="size-4" />,
  folder: <Folder className="size-4" />,
  plug: <Plug className="size-4" />,
}

// Connecting an account: its address (or what the Mac asks), a password where it takes one, or
// the provider's own sign-in page: in place on Set up Alpha's tiles, where what is connected is read and
// kept from then on, the getting to know you being what it is for (Settings › Connections connects
// with its own dialog, connect/ConnectApp.tsx, and keeps nothing).
export function ConnectForm({
  connector: c,
  appSet,
  account: given,
  onDone,
  onCancel,
}: {
  connector: ConnectorView
  appSet: boolean | null
  account?: string // the address it is for, when it is known (Connect again, Add mail on a line)
  onDone: () => void
  onCancel: () => void
}) {
  const system = c.auth === 'system'
  const inBrowser = c.auth === 'browser'
  const asPerson = c.signsInWith ?? null
  const opening = useAct()
  const [account, setAccount] = useState(
    given ??
      (system
        ? (c.account.placeholder ?? c.account.label)
        : inBrowser
          ? (c.account.placeholder ?? c.name)
          : ''),
  )
  const [secret, setSecret] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  // the refusal's code, which the form acts on (System Settings after a no), never its words
  const [code, setCode] = useState<string | undefined>(undefined)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setProblem(null)
    try {
      const made = await api.post<{ id: string; state: string }>('/api/connections', {
        connector: c.name,
        account,
        ...(c.secret ? { secret } : {}),
        settingUp: true,
      })
      // a site read as the person: they sign in themselves, in its own window of Chrome; signed
      // in as the person: on the provider's own page, in their browser
      if (inBrowser && made.state === 'needs_sign_in')
        await api.post(`/api/connections/${made.id}/sign-in`)
      if (asPerson && made.state === 'needs_sign_in') await signInWith(made.id)
      setSecret('')
      onDone()
    } catch (err) {
      setProblem(err instanceof Problem ? err.message : 'That did not connect.')
      setCode(err instanceof Problem ? err.code : undefined)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      {system ? (
        <p data-step className="text-ink-2 text-md">
          Your Mac asks next whether Alpha may read your {c.title.toLowerCase()}: say yes there.
        </p>
      ) : inBrowser ? (
        <p className="text-ink-2 text-md">
          {c.warning ??
            `${c.title} opens in its own window of Google Chrome: sign in there yourself, then quit that Chrome. Alpha reads it as you would, and needs your yes to type, post or send anything there.`}
        </p>
      ) : (
        <label className="flex flex-col gap-1 text-md" htmlFor={`${c.name}-account`}>
          <span className="text-ink-2">{c.account.label}</span>
          <Field
            id={`${c.name}-account`}
            value={account}
            placeholder={c.account.placeholder}
            onChange={(e) => setAccount(e.target.value)}
            autoComplete="username"
          />
        </label>
      )}
      {asPerson && (
        <p className="text-ink-3 text-sm">
          {appSet
            ? `${asPerson.title}’s sign-in page opens in your browser. Sign in there as this address; Alpha never sees your password.`
            : `${asPerson.title} needs one setup for the whole firm first.`}
        </p>
      )}
      {c.secret && (
        <label className="flex flex-col gap-1 text-md" htmlFor={`${c.name}-secret`}>
          <span className="text-ink-2">{c.secret.label}</span>
          <SecretField
            id={`${c.name}-secret`}
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
          />
          <span className="text-ink-3 text-sm">
            {c.secret.help}{' '}
            {c.secret.url && (
              <a
                className="text-accent underline underline-offset-3"
                href={c.secret.url}
                target="_blank"
                rel="noreferrer"
              >
                Make one
              </a>
            )}
          </span>
        </label>
      )}
      {problem && (
        <div className="flex flex-wrap items-center gap-2 text-bad text-md">
          <span>{problem}</span>
          {code === 'system_settings' && c.system && (
            <Button
              size="sm"
              busy={opening.busy}
              disabled={opening.busy}
              onClick={() =>
                void opening.act(() => api.post('/api/setup/settings', { pane: c.system?.pane }))
              }
            >
              Open System Settings
            </Button>
          )}
        </div>
      )}
      <Foot onCancel={onCancel}>
        <Button
          type="submit"
          size="sm"
          variant="primary"
          disabled={busy || !account.trim() || (!!c.secret && !secret.trim()) || appSet === false}
        >
          {busy
            ? 'Connecting…'
            : inBrowser
              ? 'Sign in with Chrome'
              : asPerson
                ? `Sign in with ${asPerson.title}`
                : 'Connect'}
        </Button>
      </Foot>
    </form>
  )
}
