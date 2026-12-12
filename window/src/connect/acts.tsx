// What a person does to something connected, the same from its line on Settings › Connections and
// from its panel: the one press that puts it right, and its ⋮, with Disconnect last.
import type { SignInAppView } from '@alpha/core/api'
import { CalendarDays, KeyRound, LogIn, Mail, SquareArrowOutUpRight, Unplug } from 'lucide-react'
import { useState } from 'react'
import { api } from '../api.ts'
import { AppSetup, signInWith } from '../SignInApps.tsx'
import { useAct } from '../ui/act.tsx'
import { Button } from '../ui/button.tsx'
import { Confirm, Dialog } from '../ui/dialog.tsx'
import { More } from '../ui/more.tsx'
import { MenuItem } from '../ui/popover.tsx'
import { AppLogo } from './AppLogo.tsx'
import type { Connected, Views } from './apps.ts'
import type { Asked } from './ConnectApp.tsx'

interface Props {
  app: Connected
  views: Views
  onAsk: (asked: Asked) => void
  onChange: () => void
}

const connectorOf = (v: Views, name: string | undefined) =>
  v.connectors.connectors.find((c) => c.name === name)

// The pop-up for one of an app's connectors, under the app's own name.
function asked(a: Connected, v: Views, connector: string): Asked['app'] | null {
  const c = connectorOf(v, connector)
  return c
    ? { name: a.name, picture: a.picture, tone: a.tone, offer: { kind: 'app', connector: c } }
    : null
}

// Signed in again: its page or its window opens, and the pop-up waits on it.
async function signIn(p: Props, connection: string): Promise<void> {
  const { on } = await signInWith(connection)
  const k = p.views.connectors.connections.find((x) => x.id === connection)
  const app = k && asked(p.app, p.views, k.connector)
  if (app) p.onAsk({ app, waiting: { connection, on } })
}

// The one button of something that needs its person; its refusal goes where it is drawn.
export function useFix(p: Props) {
  const { busy, problem, act } = useAct(p.onChange)
  const f = p.app.needs?.fix
  const press = () => {
    if (!f) return
    if (f.do === 'form') {
      const app = asked(p.app, p.views, f.connector)
      if (app) p.onAsk({ app, account: f.account })
      return
    }
    void act(async () => {
      if (f.do === 'settings') return api.post('/api/setup/settings', { pane: f.pane })
      if (f.do === 'again') return api.post(`/api/connections/${f.connection}/sync`)
      await signIn(p, f.connection)
    })
  }
  const button = p.app.needs && p.app.mine && (
    <Button size="sm" variant="primary" busy={busy} onClick={press}>
      {p.app.needs.press}
    </Button>
  )
  return { button, problem }
}

// ⋮: the page of a computer, what can be added to an account, signing in again, the firm's own
// sign-in app, and Disconnect. Nothing to do with it (someone else's), and there is none.
export function AppMenu(p: Props) {
  const { app: a, views: v } = p
  const { busy, problem, act } = useAct(p.onChange)
  const [leaving, setLeaving] = useState(false)
  const [setting, setSetting] = useState<SignInAppView | null>(null)
  const k = a.connection
  const oauth = a.line?.connections.find((x) => x.auth === 'oauth')
  const c = connectorOf(v, k?.connector ?? oauth?.connector)
  const firm =
    v.owner && c?.signsInWith
      ? v.connectors.signInApps.find((s) => s.provider === c.signsInWith?.provider && s.set)
      : undefined
  // signed in to on a page, which Alpha cannot always tell has ended (a website's most of all)
  const again = a.site
    ? () =>
        p.onAsk({
          app: {
            name: a.name,
            picture: a.picture,
            tone: a.tone,
            offer: { kind: 'site', address: a.site?.site ?? '' },
          },
        })
    : k?.inBrowser || k?.signsInWith
      ? () => void act(() => signIn(p, k.id))
      : oauth
        ? () => void act(() => signIn(p, oauth.id))
        : null
  const leave = async () => {
    if (a.computer) return api.delete(`/api/computers/${a.computer.id}`)
    if (a.site) return api.post('/api/sites/sign-out', { site: a.site.site })
    if (a.line)
      return api.post('/api/connect/accounts/delete', {
        provider: a.line.provider,
        account: a.line.account,
      })
    if (!k) return
    await api.delete(`/api/connections/${k.id}`)
    // an app signed in to on its site: out of the site too, so nothing of it is left behind
    const site = v.sites.find((s) => s.site === c?.site)
    if (site) await api.post('/api/sites/sign-out', { site: site.site })
  }
  if (!a.mine) return null
  return (
    <>
      <More label={`More for ${a.name}`} shown disabled={busy}>
        {(close) => {
          const then = (fn: () => void) => () => {
            close()
            fn()
          }
          return (
            <>
              {a.computer && (
                <MenuItem
                  onClick={then(() => {
                    window.location.hash = `#/computer/${a.computer?.id}`
                  })}
                >
                  <SquareArrowOutUpRight className="size-3.5" />
                  Open page
                </MenuItem>
              )}
              {a.line?.adds.map((add) => {
                const app = asked(a, v, add === 'mail' ? 'gmail' : 'google')
                return (
                  app && (
                    <MenuItem
                      key={add}
                      onClick={then(() => p.onAsk({ app, account: a.line?.account }))}
                    >
                      {add === 'mail' ? (
                        <Mail className="size-3.5" />
                      ) : (
                        <CalendarDays className="size-3.5" />
                      )}
                      {add === 'mail' ? 'Add its mail' : 'Add its calendar and contacts'}
                    </MenuItem>
                  )
                )
              })}
              {again && (
                <MenuItem onClick={then(again)}>
                  <LogIn className="size-3.5" />
                  Sign in again
                </MenuItem>
              )}
              {firm && (
                <MenuItem onClick={then(() => setSetting(firm))}>
                  <KeyRound className="size-3.5" />
                  Change the firm’s sign-in
                </MenuItem>
              )}
              {!a.computer?.here && (
                <MenuItem danger onClick={then(() => setLeaving(true))}>
                  <Unplug className="size-3.5" />
                  Disconnect
                </MenuItem>
              )}
            </>
          )
        }}
      </More>
      <Confirm
        open={leaving}
        title={`Disconnect ${a.name}?`}
        yes="Disconnect"
        busy={busy}
        done={{ words: `${a.name} is disconnected.` }}
        onClose={() => setLeaving(false)}
        onYes={async () => {
          const ok = await act(leave)
          if (ok) setLeaving(false)
          return ok
        }}
      >
        Your agents can no longer reach it. What you kept of it in Alpha stays, and you can connect
        it again any time.
        {problem && <span className="mt-2 block text-bad">{problem}</span>}
      </Confirm>
      {setting && (
        <Dialog
          open
          wide
          title={`${setting.title} sign-in`}
          lead={<AppLogo app={a} />}
          onClose={() => setSetting(null)}
        >
          <AppSetup
            app={setting}
            onSaved={() => {
              setSetting(null)
              p.onChange()
            }}
          />
        </Dialog>
      )}
    </>
  )
}
