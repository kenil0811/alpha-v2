// The document of one kind on a row, its pages drawn whole with what changed in it marked, and a box
// beside it where the person says what to change: the row's own button makes it again as they ask,
// and the new one takes its place here.
import type { DrawnDocument } from '@alpha/core/api'
import { useEffect, useState } from 'react'
import { api } from '../api.ts'
import { Refusal, useAct } from '../ui/act.tsx'
import { Button } from '../ui/button.tsx'
import { cn } from '../ui/cn.ts'
import { saveCoreFile } from '../ui/core-file.tsx'
import { FOCUS } from '../ui/field.tsx'
import { Frame } from '../ui/frame.tsx'
import { Empty } from '../ui/section.tsx'
import { MarkedPdf } from './MarkedPdf.tsx'
import { KeepIt, Picks } from './Picks.tsx'

// What a text quotes: the lines to mark on the document it stands beside.
const quoted = (words: string) => [...words.matchAll(/“([^”]{9,})”/g)].map((m) => m[1] as string)

export function Document({
  view,
  row,
  onChange,
}: {
  view: DrawnDocument
  row: string
  onChange: () => void
}) {
  const { file, beside, change, picks } = view
  const marks = beside.flatMap((b) => quoted(b.words))
  return (
    <div className="flex flex-col gap-5">
      {picks && picks.options.length > 0 && <Picks picks={picks} row={row} onDone={onChange} />}
      {sheet()}
    </div>
  )
  function sheet() {
    return (
      <div className="grid items-start gap-4 @3xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          {!file ? (
            <Empty>No {view.kind.toLowerCase()} on it yet.</Empty>
          ) : file.pdf ? (
            <MarkedPdf key={file.hash} file={file} marks={marks} />
          ) : (
            <a href={`#/file/${file.hash}`} className="text-accent">
              {file.name}
            </a>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-4 @3xl:sticky @3xl:top-4">
          {beside.map((b) => (
            <Frame key={b.name} className="flex flex-col gap-1">
              <span className="font-medium text-ink-3 text-sm">{b.name}</span>
              <span className="whitespace-pre-wrap text-md text-ink">
                {b.words.replace(/\n{2,}/g, '\n')}
              </span>
            </Frame>
          ))}
          {change && (
            <Change row={row} change={change} now={file?.hash ?? null} onDone={onChange} />
          )}
          {file && (
            <div className="flex flex-wrap items-center gap-2">
              {picks?.keep && <KeepIt keep={picks.keep} row={row} onDone={onChange} />}
              <Button
                size="sm"
                onClick={() => void saveCoreFile(`/api/files/${file.hash}`, file.name)}
              >
                Export
              </Button>
            </div>
          )}
        </div>
      </div>
    )
  }
}

// The person's own words, and the document changed as they ask: busy until it is, then what was done,
// as the one who did it says. While the document is the same one as before, it says so, whatever was
// said, and their words stay in the box.
function Change({
  row,
  change,
  now,
  onDone,
}: {
  row: string
  change: NonNullable<DrawnDocument['change']>
  now: string | null // the document as it is
  onDone: () => void
}) {
  const [words, setWords] = useState('')
  const [did, setDid] = useState<{ words: string; was: string | null } | null>(null)
  const done = !!did && did.was !== now
  useEffect(() => {
    if (done) setWords('')
  }, [done])
  const { busy, problem, act } = useAct()
  const send = () =>
    void act(async () => {
      setDid(null)
      const was = now
      const out = await api.post<{ words: string }>(`/api/automations/${change.automation}/run`, {
        row,
        words: words.trim(),
      })
      onDone()
      // the run's words start with its workflow's name, which the box already has over it
      const said = out.words.startsWith(`${change.label}: `)
        ? out.words.slice(change.label.length + 2)
        : out.words
      setDid({ words: said, was })
    })
  return (
    <Frame className="flex flex-col gap-2.5">
      <label className="flex flex-col gap-1.5">
        <span className="font-medium text-ink text-md">{change.label}</span>
        <textarea
          rows={3}
          value={words}
          disabled={busy}
          placeholder={change.box}
          onChange={(e) => setWords(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && words.trim()) send()
          }}
          className={cn(
            'w-full resize-y rounded-md border border-line bg-surface px-2.5 py-1.5 text-ink text-md placeholder:text-ink-3',
            FOCUS,
          )}
        />
      </label>
      <div className="flex items-center gap-2">
        {busy ? (
          <span className="text-ink-3 text-sm">Alpha is changing it, about half a minute</span>
        ) : (
          <Refusal words={problem} />
        )}
        <Button
          variant="primary"
          className="ml-auto"
          busy={busy}
          disabled={!words.trim()}
          onClick={send}
        >
          Ask Alpha
        </Button>
      </div>
      {did && !busy && (
        <p role="status" className={cn('text-sm', done ? 'text-ink-2' : 'text-warn')}>
          {done ? did.words : `It is as it was. ${did.words}`}
        </p>
      )}
    </Frame>
  )
}
