// What Alpha may reach on a computer of the person's, a switch each, and its folders: one connection,
// whether the computer lends them through Alpha Bridge or Alpha runs on it.
import type { ComputerView } from '@alpha/core/api'
import { useState } from 'react'
import { api, Problem, wordsOf } from '../api.ts'
import { ComputerReads } from '../ComputerReads.tsx'
import { Refusal, useAct } from '../ui/act.tsx'
import { Button } from '../ui/button.tsx'
import { cutTip } from '../ui/cut-tip.ts'
import { Switch } from '../ui/switch.tsx'
import type { Views } from './apps.ts'

export function ComputerSwitches({
  computer: pc,
  views,
  onChange,
}: {
  computer: ComputerView
  views: Views
  onChange: () => void
}) {
  return (
    <div className="flex flex-col gap-2">
      {pc.here ? (
        <HereReads views={views} onChange={onChange} />
      ) : (
        <ComputerReads computer={pc} plain switches onChange={onChange} />
      )}
      <Folders computer={pc} onChange={onChange} />
    </div>
  )
}

// The computer Alpha runs on: macOS asks the person once as each is switched on.
function HereReads({ views: v, onChange }: { views: Views; onChange: () => void }) {
  const { connectors, connections } = v.connectors
  const { busy, problem, act } = useAct(onChange)
  // macOS was told no once: only its own settings can say yes now
  const [pane, setPane] = useState<string | null>(null)
  const reads = connectors.filter((c) => c.auth === 'system' && !c.onComputer)
  if (!reads.length) return null
  return (
    <>
      <ul className="flex flex-col">
        {reads.map((c) => {
          const k = connections.find(
            (x) => x.connector === c.name && !x.computer && x.state !== 'paused',
          )
          return (
            <li
              key={c.name}
              className="flex items-center gap-2 border-hair border-t py-1.5 text-md first:border-t-0"
            >
              <span className="min-w-0 flex-1 truncate text-ink">{c.title}</span>
              {k && k.state !== 'connected' && (
                <span className="min-w-0 truncate text-sm text-warn" {...cutTip(k.health ?? '')}>
                  {k.health}
                </span>
              )}
              <Switch
                checked={!!k}
                disabled={busy}
                label={c.title}
                named
                onChange={(on) =>
                  void act(async () => {
                    setPane(null)
                    if (!on) return k && api.delete(`/api/connections/${k.id}`)
                    try {
                      await api.post('/api/connections', {
                        connector: c.name,
                        account: c.account.placeholder ?? c.account.label,
                      })
                    } catch (err) {
                      if (err instanceof Problem && err.code === 'system_settings')
                        setPane(c.system?.pane ?? null)
                      throw new Error(wordsOf(err))
                    }
                  })
                }
              />
            </li>
          )
        })}
      </ul>
      <Refusal words={problem} />
      {pane && (
        <Button
          size="sm"
          className="self-start"
          onClick={() => void act(() => api.post('/api/setup/settings', { pane }))}
        >
          Open System Settings
        </Button>
      )}
    </>
  )
}

// Its folders by name, and one more: picked on the computer itself, or by its path on this one.
function Folders({ computer: pc, onChange }: { computer: ComputerView; onChange: () => void }) {
  const { busy, problem, act } = useAct(onChange)
  const [asked, setAsked] = useState(false)
  const folders = pc.lends.filter((l) => l.connector === 'folder' && l.state !== 'paused')
  const names = folders.map((l) => l.account.split(/[\\/]/).filter(Boolean).at(-1) ?? l.account)
  const page = `#/computer/${pc.id}`
  return (
    <>
      <div className="flex items-center gap-2 border-hair border-t pt-2 text-md">
        <a href={page} className="shrink-0 text-ink hover:underline">
          Folders
        </a>
        <span className="min-w-0 flex-1 truncate text-ink-3 text-sm" {...cutTip(names.join(', '))}>
          {names.join(', ')}
        </span>
        <Button
          size="sm"
          busy={busy}
          disabled={!pc.online}
          onClick={() => {
            if (pc.here) window.location.hash = page
            else void act(() => api.post(`/api/computers/${pc.id}/pick`)).then((ok) => setAsked(ok))
          }}
        >
          Add a folder
        </Button>
      </div>
      {asked && (
        <p data-step className="text-ink-2 text-sm">
          Pick the folder on {pc.name}: its picker is open there.
        </p>
      )}
      <Refusal words={problem} />
    </>
  )
}
