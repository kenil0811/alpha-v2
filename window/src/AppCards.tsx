// Home's app cards (ui-rules O4, Kenil's calls of 30 Nov, as the proposal draws them): a square card
// for each app the person added from Add, its number first (new since they last opened it, or
// today's), then what Alpha prepared; a click shows its newest lines inside it, each opening beside;
// its ⋮ or a right-click gives Setup (beside), Open and Hide from Home. Each person's own.
import type { HomeAppView } from '@alpha/core/api'
import { EyeOff, PanelRightOpen, Plus, SlidersHorizontal } from 'lucide-react'
import { type MouseEvent, useCallback, useEffect, useRef, useState } from 'react'
import { api } from './api.ts'
import { openLink } from './opened.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Button } from './ui/button.tsx'
import { More } from './ui/more.tsx'
import { notify } from './ui/notice.tsx'
import { MenuItem, Popover } from './ui/popover.tsx'

// The apps on offer and those on this person's Home, today's counted in their own day (W7).
export function useHomeApps(version: unknown) {
  const [apps, setApps] = useState<HomeAppView[]>([])
  const load = useCallback(() => {
    const from = new Date()
    from.setHours(0, 0, 0, 0)
    const to = new Date(from)
    to.setDate(to.getDate() + 1)
    const q = `from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`
    api.get<HomeAppView[]>(`/api/home/apps?${q}`).then(setApps, () => undefined)
  }, [])
  useEffect(() => {
    void version
    load()
  }, [load, version])
  return { apps, load }
}

// On or off Home, and the notice that says so, with Undo (L33).
function useOnHome(onChange: () => void) {
  const { busy, problem, act } = useAct(onChange)
  const put = (a: HomeAppView, on: boolean) =>
    act(() => api.post(`/api/home/apps/${a.table}`, { on })).then((ok) => {
      if (ok && !on)
        notify({
          words: `${a.name} is off Home.`,
          undo: () => void api.post(`/api/home/apps/${a.table}`, { on: true }).then(onChange),
        })
    })
  return { busy, problem, put }
}

// Add, at Home's top right: the connected apps that have a card, those on Home ticked.
export function AddApp({ apps, onChange }: { apps: HomeAppView[]; onChange: () => void }) {
  const anchor = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const { busy, problem, put } = useOnHome(onChange)
  if (!apps.length) return null
  return (
    <span className="flex items-center gap-2">
      <Refusal words={problem} />
      <Button
        ref={anchor}
        size="sm"
        busy={busy}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Plus className="size-3.5" />
        Add
      </Button>
      <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} align="end">
        {apps.map((a) => (
          <MenuItem
            key={a.table}
            checked={a.on}
            onClick={() => {
              setOpen(false)
              void put(a, !a.on)
            }}
          >
            {a.name}
          </MenuItem>
        ))}
      </Popover>
    </span>
  )
}

const counted = (a: HomeAppView) => (a.counts === 'today' ? `${a.count} today` : `${a.count} new`)

export function AppCard({ app: a, onChange }: { app: HomeAppView; onChange: () => void }) {
  const [lines, setLines] = useState(false)
  const [at, setAt] = useState<{ x: number; y: number } | null>(null)
  const { problem, put } = useOnHome(onChange)
  const menu = (close: () => void) => (
    <>
      <MenuItem
        onClick={() => {
          close()
          // beside Home, never away from it (Kenil, 30 Nov)
          openLink(`#/module-setup/${a.module}`)
        }}
      >
        <SlidersHorizontal className="size-3.5" />
        Setup
      </MenuItem>
      <MenuItem
        onClick={() => {
          close()
          openLink(`#/table/${a.table}`)
        }}
      >
        <PanelRightOpen className="size-3.5" />
        Open {a.name}
      </MenuItem>
      <MenuItem
        onClick={() => {
          close()
          void put(a, false)
        }}
      >
        <EyeOff className="size-3.5" />
        Hide from Home
      </MenuItem>
    </>
  )
  return (
    // the right-click is the ⋮'s menu again (S4)
    <section
      aria-label={a.name}
      onContextMenu={(e: MouseEvent) => {
        e.preventDefault()
        setAt({ x: e.clientX, y: e.clientY })
      }}
      className="flex aspect-square flex-col gap-2 overflow-hidden p-4"
    >
      <div className="flex items-center gap-1.5">
        <b className="font-semibold text-accent text-md tabular-nums">{counted(a)}</b>
        <b className="min-w-0 flex-1 truncate font-semibold text-ink text-md">{a.name}</b>
        <More label={`More for ${a.name}`} shown>
          {menu}
        </More>
      </div>
      {lines ? (
        <ul className="-mx-2 flex min-h-0 flex-col overflow-y-auto">
          {a.lines.map((l) => (
            <li key={l.row}>
              <button
                type="button"
                onClick={() => openLink(`#/row/${l.row}`)}
                className="flex w-full flex-col rounded-md px-2 py-1 text-left hover:bg-hover"
              >
                <span className="truncate text-ink text-sm">{l.words}</span>
                {l.sub && <span className="truncate text-ink-3 text-sm">{l.sub}</span>}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <button
          type="button"
          onClick={() => setLines(true)}
          className="flex min-h-0 flex-1 flex-col items-start gap-1 text-left"
        >
          {a.drafts > 0 && (
            <span className="text-ink text-md">
              {a.drafts} draft{a.drafts === 1 ? '' : 's'} ready, in Needs you
            </span>
          )}
          {a.lines[0] && (
            <span className="w-full truncate text-ink-2 text-sm">
              {a.counts === 'today' ? 'Next: ' : ''}
              {a.lines[0].words}
            </span>
          )}
        </button>
      )}
      <Refusal words={problem} />
      <Popover point={at} open={!!at} onClose={() => setAt(null)}>
        {menu(() => setAt(null))}
      </Popover>
    </section>
  )
}
