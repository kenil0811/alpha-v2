// Settings › Files: every file Alpha has kept, from a folder, mail or a drop, the newest
// first: what brought it, when, and whether it was read. A file opens as it does from a value's
// source. A file made for this person from their conversation (Export) is listed for them alone,
// and theirs to delete, in its ⋮ and on a right-click.
import type { KeptFileView } from '@alpha/core/api'
import { File as FileIcon, FileSpreadsheet, FileText } from 'lucide-react'
import { type MouseEvent, useCallback, useEffect, useState } from 'react'
import { api, wordsOf } from './api.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Confirm } from './ui/dialog.tsx'
import { DropZone } from './ui/drop-zone.tsx'
import { Field } from './ui/field.tsx'
import { sizeWords as size } from './ui/file-line.tsx'
import { List, Row, Tile } from './ui/list.tsx'
import { More } from './ui/more.tsx'
import { Pill, type Tone } from './ui/pill.tsx'
import { DeleteItem, Popover } from './ui/popover.tsx'
import { Section } from './ui/section.tsx'
import { Segmented } from './ui/segmented.tsx'
import { updatedWords } from './ui/update-now.tsx'

const iconOf = (f: KeptFileView) =>
  /sheet|excel|csv/.test(f.mime) ? (
    <FileSpreadsheet className="size-4" />
  ) : /pdf|text|word/.test(f.mime) ? (
    <FileText className="size-4" />
  ) : (
    <FileIcon className="size-4" />
  )

const READ: Record<KeptFileView['read'], [string, Tone]> = {
  read: ['Read', 'good'],
  reading: ['Being read', 'neutral'],
  failed: ['Not read', 'bad'],
  kept: ['Saved as it is', 'neutral'],
}

// The modules the files belong to, each with how many, and how many belong to none.
function byModule(files: KeptFileView[]) {
  const counts = new Map<string, { id: string; name: string; count: number }>()
  for (const f of files)
    for (const m of f.modules) counts.set(m.id, { ...m, count: (counts.get(m.id)?.count ?? 0) + 1 })
  return {
    modules: [...counts.values()].sort((a, b) => a.name.localeCompare(b.name)),
    none: files.filter((f) => !f.modules.length).length,
  }
}

export function KeptFiles({ version, module }: { version: number; module: string | null }) {
  const [files, setFiles] = useState<KeptFileView[] | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [find, setFind] = useState('')
  const [of, setOf] = useState(module ?? 'all') // a module's files, those of none, or all
  useEffect(() => setOf(module ?? 'all'), [module])
  const load = useCallback(() => {
    api.get<KeptFileView[]>('/api/files').then(setFiles, (e) => setProblem(wordsOf(e)))
  }, [])
  // read again whenever the world changes (a folder bringing a file, a PDF read)
  useEffect(() => {
    if (version >= 0) load()
  }, [load, version])
  const [busy, setBusy] = useState(false)
  // a made file's Delete, from its ⋮ or a right-click, asked first
  const [at, setAt] = useState<{ point: { x: number; y: number }; file: KeptFileView } | null>(null)
  const [deleting, setDeleting] = useState<KeptFileView | null>(null)
  const removing = useAct(load)
  const menuAt = (e: MouseEvent, file: KeptFileView) => {
    e.preventDefault()
    setAt({ point: { x: e.clientX, y: e.clientY }, file })
  }
  const bring = async (picked: File[]) => {
    setBusy(true)
    for (const f of picked) await api.upload(f).catch(() => setProblem(`${f.name} did not go in.`))
    setBusy(false)
    load()
  }
  if (!files) return <Refusal words={problem} />
  const words = find.trim().toLowerCase()
  const by = byModule(files)
  const picked = of === 'none' || by.modules.some((m) => m.id === of) ? of : 'all'
  const shown = files.filter(
    (f) =>
      (picked === 'all' ||
        (picked === 'none' ? !f.modules.length : f.modules.some((m) => m.id === picked))) &&
      (!words || f.name.toLowerCase().includes(words)),
  )
  return (
    <Section
      title="Files"
      about="Every file Alpha has kept: from your folders and computers, your mail, and what you dropped in. Each opens where you can read it with its places."
    >
      {files.length > 0 && (
        <Field
          aria-label="Find a file"
          placeholder="Find a file"
          value={find}
          onChange={(e) => setFind(e.target.value)}
        />
      )}
      {by.modules.length > 0 && (
        <div className="overflow-x-auto">
          <Segmented
            label="Module"
            value={picked}
            onChange={setOf}
            options={[
              { value: 'all', label: `All ${files.length}` },
              ...by.modules.map((m) => ({ value: m.id, label: `${m.name} ${m.count}` })),
              ...(by.none ? [{ value: 'none', label: `No module ${by.none}` }] : []),
            ]}
          />
        </div>
      )}
      {shown.length > 0 ? (
        <List>
          {shown.map((f) => {
            const [label, tone] = f.made ? (['Made for you', 'neutral'] as const) : READ[f.read]
            return (
              <Row
                key={f.hash}
                onContextMenu={f.made ? (e) => menuAt(e, f) : undefined}
                lead={<Tile>{iconOf(f)}</Tile>}
                title={
                  <a className="hover:underline hover:underline-offset-3" href={`#/file/${f.hash}`}>
                    {f.name}
                  </a>
                }
                sub={`${
                  f.modules.length ? `${f.modules.map((m) => m.name).join(', ')} · from` : 'From'
                } ${f.from} · ${updatedWords(f.at)} · ${size(f.size)}${
                  f.read === 'failed' && f.words ? ` · ${f.words}` : ''
                }`}
                actions={
                  <>
                    <Pill tone={tone}>
                      {f.read === 'read' && f.words ? `${label}: ${f.words}` : label}
                    </Pill>
                    {f.made && (
                      <More label={`More for ${f.name}`}>
                        {(close) => (
                          <DeleteItem
                            onClick={() => {
                              close()
                              setDeleting(f)
                            }}
                          />
                        )}
                      </More>
                    )}
                  </>
                }
              />
            )
          })}
        </List>
      ) : files.length ? (
        <p className="text-ink-3 text-md">
          {words ? 'No file has that in its name.' : 'No files here.'}
        </p>
      ) : (
        // none yet: a place to drop the first ones
        <DropZone busy={busy} onFiles={(f) => void bring(f)} />
      )}
      <Refusal words={problem} />
      <Popover point={at?.point ?? null} open={!!at} onClose={() => setAt(null)}>
        <DeleteItem
          onClick={() => {
            setDeleting(at?.file ?? null)
            setAt(null)
          }}
        />
      </Popover>
      <Confirm
        open={!!deleting}
        title={`Delete ${deleting?.name ?? 'this file'}?`}
        yes="Delete"
        busy={removing.busy}
        onClose={() => setDeleting(null)}
        done={{ words: `Deleted ${deleting?.name ?? 'the file'}.` }}
        onYes={() => removing.act(() => api.delete(`/api/files/${deleting?.hash}`))}
      >
        It was made for you alone, from your conversation. It can’t be brought back: ask for it
        again to make it anew.
        <Refusal words={removing.problem} />
      </Confirm>
    </Section>
  )
}
