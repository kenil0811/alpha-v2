// Kept in sync (Settings › Workflows; Kenil, 12 Dec): what Alpha copies of a connection on a schedule
// into a table, each opening that table, to check for oneself, with its count, where it comes from,
// how often, when it last did, its switch, and ⋮ with Sync and Keep in sidebar. Nothing is copied
// until someone asks for it: an agent turns one on at the person's words, a module at its Turn it
// on, and this is where all of it is seen and stopped. Off, the rows already copied stay in their
// table.
import type { SyncView } from '@alpha/core/api'
import { PanelLeft, PanelLeftClose, RefreshCw, Table2, Workflow } from 'lucide-react'
import { api } from './api.ts'
import { openLink } from './opened.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Failed, useLoad } from './ui/failed.tsx'
import { More } from './ui/more.tsx'
import { Part } from './ui/part.tsx'
import { MenuItem } from './ui/popover.tsx'
import { SmallCell, SmallRow, SmallTable } from './ui/small-table.tsx'
import { Switch } from './ui/switch.tsx'
import { full, updatedWords } from './ui/update-now.tsx'

export function KeptInSync({ version }: { version: number }) {
  const { data, failed, retry } = useLoad<SyncView[]>(version >= 0 ? '/api/syncs' : null, version)
  // nothing kept says nothing (T5)
  if (data ? !data.length : !failed) return null
  return (
    <Part
      title="Kept in sync"
      about="What Alpha copies from your connections and keeps the same, each in a table of its own. Ask any agent to keep something, or to stop. Off, what was copied stays."
    >
      {failed && !data && <Failed words={failed} onRetry={retry} />}
      {!!data?.length && (
        <SmallTable
          head={[
            { name: 'What' },
            { name: 'From', className: 'w-[32%]' },
            { name: 'How often', className: 'w-[18%]' },
            { name: 'Last copied', className: 'w-[18%]' },
            { name: 'On', className: 'w-20', quiet: true },
          ]}
        >
          {data.map((s) => (
            <SyncRow key={s.id} sync={s} onChange={retry} />
          ))}
        </SmallTable>
      )}
    </Part>
  )
}

const upFirst = (words: string) => `${words.charAt(0).toUpperCase()}${words.slice(1)}`

function SyncRow({ sync: s, onChange }: { sync: SyncView; onChange: () => void }) {
  const { busy, problem, act } = useAct(onChange)
  // one of a connection: its app and account; a module's own: its app and the module
  // a Mac's Contacts are the Mac's
  const from = s.app === s.name ? s.account : `${s.app} · ${s.account}`
  return (
    <SmallRow>
      <SmallCell tip={s.name}>
        {s.table ? (
          <a href={`#/table/${s.table.id}`} className="truncate text-ink hover:underline">
            {s.name}
          </a>
        ) : (
          <span className="truncate text-ink">{s.name}</span>
        )}
        {s.table && (
          <span className="shrink-0 text-ink-3 text-sm">{s.table.rows.toLocaleString()}</span>
        )}
      </SmallCell>
      <SmallCell tip={from} className="text-ink-2">
        <span className="truncate">{from}</span>
      </SmallCell>
      <SmallCell tip={s.often} className="text-ink-2">
        <span className="truncate">{s.often}</span>
      </SmallCell>
      <SmallCell
        className="text-ink-2"
        tip={s.problem ?? (s.lastAt ? full(new Date(s.lastAt)) : null)}
      >
        {s.problem ? (
          <span className="truncate text-warn">{s.problem}</span>
        ) : (
          s.lastAt && <span className="truncate">{upFirst(updatedWords(s.lastAt))}</span>
        )}
      </SmallCell>
      <SmallCell end className="max-w-none whitespace-nowrap">
        <Refusal words={problem} />
        <Switch
          checked={s.on}
          disabled={busy}
          label={s.name}
          onChange={(on) =>
            act(() =>
              s.workflow
                ? api.post(`/api/automations/${s.workflow}`, { state: on ? 'on' : 'paused' })
                : api.post('/api/syncs', { connection: s.connection, keeps: s.keeps, on }),
            )
          }
        />
        <More label={`More for ${s.name}`} shown disabled={busy}>
          {(close) => (
            <>
              <MenuItem
                disabled={!s.on}
                reason={s.on ? undefined : 'Switch it on first'}
                onClick={() => {
                  close()
                  void act(() =>
                    s.workflow
                      ? api.post(`/api/automations/${s.workflow}/run`)
                      : api.post(`/api/connections/${s.connection}/sync`),
                  )
                }}
              >
                <RefreshCw className="size-3.5" />
                Sync
              </MenuItem>
              {s.table && (
                <MenuItem
                  onClick={() => {
                    close()
                    openLink(`#/table/${s.table?.id}`)
                  }}
                >
                  <Table2 className="size-3.5" />
                  Open its table
                </MenuItem>
              )}
              {s.workflow && (
                <MenuItem
                  onClick={() => {
                    close()
                    openLink(`#/automation/${s.workflow}`)
                  }}
                >
                  <Workflow className="size-3.5" />
                  Open its workflow
                </MenuItem>
              )}
              {s.table && s.table.sidebar !== null && (
                <MenuItem
                  onClick={() => {
                    close()
                    const shown = !s.table?.sidebar
                    void act(() => api.post(`/api/tables/${s.table?.id}/sidebar`, { shown }))
                  }}
                >
                  {s.table.sidebar ? (
                    <PanelLeftClose className="size-3.5" />
                  ) : (
                    <PanelLeft className="size-3.5" />
                  )}
                  {s.table.sidebar ? 'Take out of sidebar' : 'Keep in sidebar'}
                </MenuItem>
              )}
            </>
          )}
        </More>
      </SmallCell>
    </SmallRow>
  )
}
