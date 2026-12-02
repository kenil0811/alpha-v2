// A module's Setup, its last tab and its one place: what runs on its own in it, every table it
// has, the files on its rows and the rules that hold in it, and no more. The rest about a module is its details, a page of its own a link on Setup opens: where
// it comes from, what it is for, the agents it brings, the notes Alpha reads first, what is the
// person's against the module's own, and on a developer's Alpha, Update from its folder.
// The core calls a module's package a kit; a person never reads that word.
import type {
  AgentView,
  AutomationView,
  Me,
  ModuleFileView,
  ModuleView,
  RuleView,
} from '@alpha/core/api'
import { CalendarClock, ChevronRight, FileText, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAgents } from './Agents.tsx'
import { api, Problem } from './api.ts'
import { Boundaries } from './Boundaries.tsx'
import { HowToWork } from './HowToWork.tsx'
import { ModuleCase } from './ModuleCase.tsx'
import { ModuleChecks } from './ModuleChecks.tsx'
import { originWords, when } from './Modules.tsx'
import { Yours } from './ModuleYours.tsx'
import { Rules } from './RulesText.tsx'
import { TableTab } from './TableTab.tsx'
import { KINDS } from './table/KindPicker.tsx'
import { dayWords } from './time.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Button } from './ui/button.tsx'
import { cn } from './ui/cn.ts'
import { Confirm } from './ui/dialog.tsx'
import { DropZone } from './ui/drop-zone.tsx'
import { Failed, useFailed } from './ui/failed.tsx'
import { Select } from './ui/field.tsx'
import { List, Row } from './ui/list.tsx'
import { NewLine } from './ui/new-line.tsx'
import { notify } from './ui/notice.tsx'
import { Part } from './ui/part.tsx'
import { Pill } from './ui/pill.tsx'
import { SIDE_WORDS } from './ui/sides.ts'
import { Switch } from './ui/switch.tsx'
import { updatedWords } from './ui/update-now.tsx'
import { Words } from './ui/words.tsx'

export function ModuleSetup({ m, onChange }: { m: ModuleView; onChange: () => void }) {
  // the lines read again whenever the module is
  const [version, setVersion] = useState(0)
  // biome-ignore lint/correctness/useExhaustiveDependencies: a fresh module view reloads its lines
  useEffect(() => setVersion((v) => v + 1), [m])
  return (
    <div className="h-full overflow-y-auto">
      <div className="flex max-w-page flex-col gap-7 px-7 py-6">
        <Rules module={m.id} version={version} />
        <Boundaries
          version={version}
          shows={(r) => r.module === m.id}
          place={{ module: m.id }}
          about={`What Alpha never does, asks you before, or may do without asking in ${m.name}, held in code on every call; one about its rows holds wherever it is asked from.`}
          forEveryone
        />
        <HowToWork version={version} module={{ id: m.id, name: m.name }} />
        {m.skills.length > 0 && (
          <Part
            title="Skills"
            about={`How a kind of job in ${m.name} is done, which Alpha follows whoever does it.`}
          >
            <List>
              {m.skills.map((s) => (
                <Row key={s.name} title={s.name} sub={s.description} />
              ))}
            </List>
          </Part>
        )}
        <Automations m={m} onChange={onChange} />
        <Tables m={m} />
        <Files m={m} />
        <a
          href={`#/module/${m.id}/details`}
          className="flex items-center gap-1 self-start text-accent text-md hover:underline"
        >
          Module details
          <ChevronRight className="size-3.5" />
        </a>
      </div>
    </div>
  )
}

// A module's details, a page of its own under Setup: all the rest there is to know about it.
export function ModuleDetails({ m, onChange }: { m: ModuleView; onChange: () => void }) {
  const [me, setMe] = useState<Me | null>(null)
  useEffect(() => {
    api.get<Me>('/api/me').then(setMe, () => undefined)
  }, [])
  const on = m.automations.filter((a) => a.state === 'on').length
  const about = [
    m.kit || m.tables.length || !m.modules.length ? originWords(m.kit) : '',
    m.automations.length ? `${on} automation${on === 1 ? '' : 's'} on` : '',
    m.modules.length ? `${m.modules.length} module${m.modules.length === 1 ? '' : 's'} inside` : '',
    m.sites ? `reads ${m.sites} site${m.sites === 1 ? '' : 's'}` : '',
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <div className="h-full overflow-y-auto">
      <div className="flex max-w-page flex-col gap-7 px-7 py-6">
        {about && <p className="text-ink-3 text-sm">{about}</p>}
        <ModuleCase m={m} onChange={onChange} />
        <ModuleChecks m={m} onChange={onChange} />
        <KitAgents m={m} />
        <Part
          title="Notes"
          about={`What Alpha reads about ${m.name} before it works on it; ask Alpha to change them.`}
        >
          <div className="text-md">
            <Words text={m.notes.replace(/^# .*\n+/, '')} />
          </div>
        </Part>
        {m.scripts.length > 0 && (
          <Part
            title="Scripts"
            about={`The code that does ${m.name}’s work by itself, the same way every time. Ask Alpha to change one.`}
          >
            <List>
              {m.scripts.map((s) => (
                <Row
                  key={s.name}
                  title={s.name}
                  sub={s.runBy.length ? `Run by ${s.runBy.join(', ')}` : 'Run when asked'}
                />
              ))}
            </List>
          </Part>
        )}
        {(m.reads.length > 0 || m.readBy.length > 0) && (
          <Part
            title="Other modules"
            about={`The modules whose tables ${m.name}’s scripts read, and those that read ${m.name}’s. A change that would break one asks you first.`}
          >
            <List>
              {m.reads.map((r) => (
                <Row
                  key={`r-${r.name}`}
                  title={
                    r.id ? (
                      <a href={`#/module/${r.id}`} className="hover:underline">
                        Reads {r.name}
                      </a>
                    ) : (
                      `Reads ${r.name}, not on this Alpha`
                    )
                  }
                  sub={r.tables.join(', ')}
                />
              ))}
              {m.readBy.map((r) => (
                <Row
                  key={`b-${r.id}`}
                  title={
                    <a href={`#/module/${r.id}`} className="hover:underline">
                      Read by {r.name}
                    </a>
                  }
                  sub={r.tables.join(', ')}
                />
              ))}
            </List>
          </Part>
        )}
        {m.kit && <Yours moduleId={m.id} onChange={onChange} />}
        {!!m.kit && !!me?.developer && me.user.role === 'owner' && <FromFolder m={m} />}
      </div>
    </div>
  )
}

// The agents its kit brought, each opening its page; they change with the kit.
function KitAgents({ m }: { m: ModuleView }) {
  const agents = useAgents(0).filter((a) => a.from.module === m.id)
  if (!agents.length) return null
  return (
    <Part title="Agents" about={`The agents ${m.name} brings. They change with it.`}>
      <List>
        {agents.map((a) => (
          <Row
            key={a.id}
            className="relative hover:bg-canvas"
            title={
              <a href={`#/agent/${a.id}`} className="after:absolute after:inset-0">
                {a.name}
              </a>
            }
            sub={a.title}
          />
        ))}
      </List>
    </Part>
  )
}

// The module's automations, listed only when it has some; Add opens a row to write one in,
// whose words go to Alpha, where automations are made, saying it is this module's.
function Automations({ m, onChange }: { m: ModuleView; onChange: () => void }) {
  const agents = useAgents(0)
  const [adding, setAdding] = useState(false)
  const keep = async (words: string) => {
    await api.post('/api/say', { words, about: { kind: 'automation', module: m.id } })
    notify({ words: 'Sent to Alpha: the automation shows here once it is made.' })
  }
  return (
    <Part
      title="Automations"
      action={
        <>
          {m.automations.length > 1 && (
            <AllAutomations moduleId={m.id} automations={m.automations} onChange={onChange} />
          )}
          <Button size="sm" onClick={() => setAdding(true)}>
            <Plus className="size-3.5" />
            Add
          </Button>
        </>
      }
    >
      {(m.automations.length > 0 || adding) && (
        <List>
          {m.automations.map((a) => (
            <OneAutomation key={a.id} a={a} agents={agents} onChange={onChange} />
          ))}
          {adding && (
            <NewLine
              label="When it runs and what it does"
              onKeep={keep}
              onClose={() => setAdding(false)}
            />
          )}
        </List>
      )}
    </Part>
  )
}

export function OneAutomation({
  a,
  agents,
  onChange,
}: {
  a: AutomationView
  agents: AgentView[]
  onChange: () => void
}) {
  const { busy, problem, act } = useAct(onChange)
  // who it wakes changes every run from then on: asked first (ui-rules M2)
  const [picked, setPicked] = useState<AgentView | null>(null)
  return (
    <>
      <Row
        lead={<CalendarClock className="size-4 text-ink-3" />}
        title={
          <a href={`#/automation/${a.id}`} className="hover:underline">
            {a.name}
          </a>
        }
        sub={`${a.state === 'on' ? 'Runs' : 'Would run'} ${a.when} · last ran ${when(a.lastRunAt)}${
          a.needs ? ` · ${a.needs}` : ''
        }`}
        actions={
          <>
            <Refusal words={problem} />
            {a.running && <Pill tone="accent">Running</Pill>}
            {a.wakes && (
              <Select
                value={a.wakes.id}
                aria-label={`The agent ${a.name} runs with`}
                disabled={busy}
                onChange={(e) => setPicked(agents.find((x) => x.id === e.target.value) ?? null)}
              >
                {agents.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </Select>
            )}
            <Button
              size="sm"
              variant="ghost"
              disabled={busy || a.running}
              onClick={() => act(() => api.post(`/api/automations/${a.id}/run`))}
            >
              Run now
            </Button>
            <Switch
              checked={a.state === 'on'}
              disabled={busy}
              label={a.name}
              onChange={(on) =>
                act(() => api.post(`/api/automations/${a.id}`, { state: on ? 'on' : 'paused' }))
              }
            />
          </>
        }
      />
      {picked && a.wakes && (
        <Confirm
          open
          title={`Run with ${picked.name} instead?`}
          yes="Change"
          done={{ words: `${a.name} now runs with ${picked.name}.` }}
          busy={busy}
          onClose={() => setPicked(null)}
          onYes={() => act(() => api.post(`/api/automations/${a.id}/agent`, { agent: picked.id }))}
        >
          {a.name} runs with {picked.name} every time from now on, in place of {a.wakes.name}.
        </Confirm>
      )}
    </>
  )
}

// Every automation of a module on at once, or all paused once they are all on.
function AllAutomations({
  moduleId,
  automations,
  onChange,
}: {
  moduleId: string
  automations: AutomationView[]
  onChange: () => void
}) {
  const { busy, problem, act } = useAct(onChange)
  const allOn = automations.every((a) => a.state === 'on')
  return (
    <>
      <Refusal words={problem} />
      <Button
        size="sm"
        disabled={busy}
        onClick={() =>
          act(() =>
            api.post(`/api/modules/${moduleId}/automations`, { state: allOn ? 'paused' : 'on' }),
          )
        }
      >
        {allOn ? 'Pause all' : 'Turn on all'}
      </Button>
    </>
  )
}

// Every table of the module in the order of its number (shape/numbers.ts), a name that opens
// it, how it opens for everyone, and how many rows it has. Right-click a table's name for Rename,
// Pin to header and Hide from header, kept per person; a double-click renames it. Whether a setup
// table or a part is kept as a tab for everyone is on that table's own ⋮ menu.
function Tables({ m }: { m: ModuleView }) {
  const at = (t: { number: string | null }) => Number(t.number?.split('.').pop() ?? 0)
  const all = [...m.tables].sort((a, b) => at(a) - at(b))
  if (!all.length) return null
  const head = 'pb-1.5 text-left font-normal text-ink-3 text-sm'
  return (
    <Part title="Tables">
      <table className="w-full border-collapse text-md">
        <thead>
          <tr>
            <th className={cn(head, 'w-20')}>No.</th>
            <th className={head}>Table</th>
            <th className={cn(head, 'w-36')}>Default view</th>
            <th className={cn(head, 'w-16 text-right')}>Rows</th>
          </tr>
        </thead>
        <tbody>
          {all.map((t) => {
            const view = KINDS.find((k) => k.kind === t.view)
            return (
              <tr key={t.id} className="border-hair border-t">
                <td className="py-1.5 text-ink-3 tabular-nums">{t.number}</td>
                <td className="max-w-0 py-1.5">
                  <TableTab table={t} module={m.id}>
                    {(on) => (
                      <div {...on} className="flex min-w-0">
                        <a href={`#/table/${t.id}`} className="truncate text-ink hover:underline">
                          {t.name}
                        </a>
                      </div>
                    )}
                  </TableTab>
                </td>
                <td className="py-1.5 text-ink-2">
                  <span className="flex items-center gap-1.5">
                    {view?.icon}
                    {view?.words ?? t.view}
                  </span>
                </td>
                <td className="py-1.5 text-right text-ink-3 tabular-nums">
                  {t.rows.toLocaleString()}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </Part>
  )
}

// The files on the module's rows, the newest first, each with its row and when it came there; the
// rest in Settings › Files on this module. A file dropped here is kept, and Alpha is asked which
// rows it goes on, since a file sits on a row.
const FEW = 12

function Files({ m }: { m: ModuleView }) {
  const [got, setGot] = useState<{ files: ModuleFileView[]; count: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const { failed, ok, fail } = useFailed()
  const [tries, setTries] = useState(0)
  useEffect(() => {
    void tries
    api
      .get<{ files: ModuleFileView[]; count: number }>(`/api/modules/${m.id}/files?limit=${FEW}`)
      .then(ok(setGot), fail)
  }, [m, tries, ok, fail])
  const bring = async (picked: File[]) => {
    setBusy(true)
    setProblem(null)
    const kept: string[] = []
    for (const f of picked)
      await api.upload(f).then(
        (k) => kept.push(k.name),
        () => setProblem(`${f.name} did not go in.`),
      )
    // the drop is the ask: their names go to Alpha, which reads they are for this module's rows
    if (kept.length)
      await api
        .post('/api/say', {
          words: kept.join(', '),
          about: { kind: 'files', module: m.id, files: kept },
        })
        .then(
          () => notify({ words: `Sent to Alpha: it puts them on ${m.name}’s rows.` }),
          () => setProblem('Alpha did not get them.'),
        )
    setBusy(false)
  }
  return (
    <Part title="Files" about={`The files on ${m.name}’s rows. Drop one here and Alpha files it.`}>
      {failed && <Failed words={failed} onRetry={() => setTries((t) => t + 1)} />}
      <DropZone onFiles={(f) => void bring(f)} busy={busy}>
        {got?.files.map((f) => (
          <div
            key={`${f.hash}-${f.row.id}`}
            className="flex items-center gap-3 px-1.5 py-1 text-md"
          >
            <FileText className="size-4 shrink-0 text-ink-3" />
            <a
              href={`#/file/${f.hash}`}
              className="min-w-0 flex-1 truncate text-ink hover:underline"
            >
              {f.name}
            </a>
            <a
              href={`#/table/${f.row.table}/${f.row.id}`}
              className="max-w-60 truncate text-ink-2 hover:underline"
            >
              {f.row.name}
            </a>
            <span className="w-28 shrink-0 text-right text-ink-3">{updatedWords(f.at)}</span>
          </div>
        ))}
      </DropZone>
      <Refusal words={problem} />
      {got && got.count > got.files.length && (
        <a
          href={`#/settings/files?module=${m.id}`}
          className="mt-2 flex items-center gap-1 self-start text-accent text-md hover:underline"
        >
          See all in Files
          <ChevronRight className="size-3.5" />
        </a>
      )}
    </Part>
  )
}

// A developer's Alpha takes a new version of a module from the folder its kit came from. Packing a
// module to install elsewhere is left out for now (Kenil, 16 Nov).
function FromFolder({ m }: { m: ModuleView }) {
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState<string | null>(null)
  const update = async () => {
    setBusy(true)
    setSaid(null)
    try {
      const r = await api.post<{ replaced: string[]; kept: string[]; added: string[] }>(
        `/api/kits/${m.id}/update`,
        {},
      )
      setSaid(
        `Updated: ${r.replaced.length + r.added.length} files from the module${
          r.kept.length ? `; kept your changes to ${r.kept.join(', ')}` : ''
        }.`,
      )
    } catch (err) {
      setSaid(err instanceof Problem ? err.message : 'The module was not updated.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Part
      title="Its folder"
      about="Take a new version of this module from the folder it came from."
    >
      <Button size="sm" variant="ghost" disabled={busy} onClick={update}>
        Update from its folder
      </Button>
      {said && <p className="mt-2 text-ink-2 text-md">{said}</p>}
    </Part>
  )
}
