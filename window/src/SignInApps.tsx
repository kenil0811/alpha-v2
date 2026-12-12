// Sign-in apps: the organisation's own app for signing in with a provider (Microsoft, Intuit), set
// up once by its IT from the setup sheet shown here, before anyone signs in with it; and a person's
// sign-in itself, on the provider's own page in their browser. An app's secret (Intuit's) is typed
// once and kept by Alpha: the field shows it is kept, never what it is.
import type { SignInAppView } from '@alpha/core/api'
import { type FormEvent, useState } from 'react'
import { api } from './api.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Button } from './ui/button.tsx'
import { CodeLine } from './ui/code-line.tsx'
import { Field, SecretField } from './ui/field.tsx'
import { Foot } from './ui/foot.tsx'

// A connection's sign-in: the provider's page opens in the person's browser (the core opens it on
// this Mac; else the window does), or a site in its own window of Chrome, on their computer (on).
export async function signInWith(connection: string): Promise<{ on: string | null }> {
  const out = await api.post<{ url?: string; opened: boolean; on?: string }>(
    `/api/connections/${connection}/sign-in`,
  )
  if (!out.opened) window.open(out.url, '_blank', 'noreferrer')
  return { on: out.on ?? null }
}

// A sign-in app's setup sheet and the boxes for what the provider gives back: in Settings, and in
// place on a connector's tile in Set up Alpha.
export function AppSetup({
  app: a,
  onSaved,
  onCancel,
}: {
  app: SignInAppView
  onSaved: () => void
  onCancel?: (() => void) | undefined // none where what holds it closes it
}) {
  const [id, setId] = useState(a.set?.app ?? '')
  const [directory, setDirectory] = useState(a.set?.directory ?? '')
  const [secret, setSecret] = useState('')
  const { busy, problem, act } = useAct()
  const save = async (e: FormEvent) => {
    e.preventDefault()
    const ok = await act(() =>
      api.post(`/api/sign-in-apps/${a.provider}`, {
        app: id,
        ...(a.fields.directory ? { directory } : {}),
        ...(a.fields.secret && secret ? { secret } : {}),
      }),
    )
    if (ok) {
      setSecret('')
      onSaved()
    }
  }
  // a secret is needed the first time; after that, an empty field keeps the one kept
  const ready =
    !!id.trim() &&
    (!a.fields.directory || !!directory.trim()) &&
    (!a.fields.secret || !!a.set?.secret || !!secret.trim())
  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <ol className="flex flex-col gap-3">
        {a.sheet.map((s, i) => (
          <li key={s.words} className="flex gap-3 text-md">
            <span className="grid size-5 shrink-0 place-items-center rounded-full bg-accent-soft text-accent text-xs">
              {i + 1}
            </span>
            <div className="flex min-w-0 flex-col gap-1.5">
              <span className="text-ink-2">{s.words}</span>
              {s.copy && (
                <span className="flex flex-wrap items-start gap-1.5">
                  {s.copy.map((v) => (
                    <CodeLine key={v} text={v} />
                  ))}
                </span>
              )}
            </div>
          </li>
        ))}
      </ol>
      <div className="grid grid-cols-2 gap-3 max-md:grid-cols-1">
        <label className="flex flex-col gap-1 text-md" htmlFor={`${a.provider}-app`}>
          <span className="text-ink-2">{a.fields.app.label}</span>
          <Field
            id={`${a.provider}-app`}
            value={id}
            placeholder={a.fields.app.example}
            onChange={(e) => setId(e.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        {a.fields.directory && (
          <label className="flex flex-col gap-1 text-md" htmlFor={`${a.provider}-directory`}>
            <span className="text-ink-2">{a.fields.directory.label}</span>
            <Field
              id={`${a.provider}-directory`}
              value={directory}
              placeholder={a.fields.directory.example}
              onChange={(e) => setDirectory(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </label>
        )}
        {a.fields.secret && (
          <label className="flex flex-col gap-1 text-md" htmlFor={`${a.provider}-secret`}>
            <span className="text-ink-2">{a.fields.secret.label}</span>
            <SecretField
              id={`${a.provider}-secret`}
              value={secret}
              placeholder={a.set?.secret ? 'Kept. Type a new one to replace it' : ''}
              onChange={(e) => setSecret(e.target.value)}
            />
          </label>
        )}
      </div>
      <Foot words={<Refusal words={problem} />} onCancel={onCancel}>
        <Button type="submit" size="sm" variant="primary" disabled={busy || !ready}>
          {busy ? 'Saving…' : 'Save'}
        </Button>
      </Foot>
    </form>
  )
}
