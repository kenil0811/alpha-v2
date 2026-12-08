// A file made from a conversation, as its line under the agent's reply shows it (Export): while it
// is made, what it reads now and how far it got, in words that move (L24); once made, the file,
// its name saving it (Saving… while it comes), its sheets, rows and size. What could not be read is
// said first, in amber with Retry; a making that failed says so in red with Retry. The line keeps
// one height throughout, so nothing under it moves as it turns into the file (L17).
import { FileArchive, FileSpreadsheet, FileText, RefreshCw } from 'lucide-react'
import { Busy } from './busy.tsx'
import { Button } from './button.tsx'
import { cn } from './cn.ts'
import { FRAME } from './frame.tsx'

export const sizeWords = (n: number): string =>
  n < 1e3 ? `${n} bytes` : n < 1e6 ? `${Math.round(n / 1e3)} KB` : `${(n / 1e6).toFixed(1)} MB`

const many = (n: number, one: string) => `${n.toLocaleString('en-GB')} ${one}${n === 1 ? '' : 's'}`

export interface FileLineProps {
  name: string // the file's name once made, else what it is called while it is made
  state: 'making' | 'made' | 'failed'
  now?: string | null | undefined // making: what it reads now
  done?: number | undefined // making: lists read so far, of `of`
  of?: number | undefined
  rows: number
  sheets?: number | undefined // made: sheets holding rows (the About sheet not counted)
  size?: number | null | undefined // made: null once the file is deleted
  onSave?: (() => void) | undefined // made: saves the file, its name pressed
  saving?: boolean | undefined
  missing?: { name: string; why: string }[] | undefined
  problem?: string | null | undefined
  onRetry?: (() => void) | undefined
  retrying?: boolean | undefined
}

// a document (Word, PDF, text) says its rows when it holds any, never sheets
const isDocument = (name: string) => /\.(docx|pdf|md|txt)$/i.test(name)

const iconOf = (name: string) =>
  /\.zip$/i.test(name) ? FileArchive : isDocument(name) ? FileText : FileSpreadsheet

export function FileLine(p: FileLineProps) {
  const Icon = iconOf(p.name)
  const gone = p.state === 'made' && p.size === null
  const missing = p.missing ?? []
  const retry = p.onRetry && (p.state === 'failed' || missing.length > 0) && !gone
  return (
    <div
      className={cn(FRAME, 'flex w-full max-w-md items-center gap-3 px-3 py-2.5')}
      aria-busy={p.state === 'making'}
    >
      <div className="grid size-8 shrink-0 place-items-center rounded-md bg-sunk text-ink-2">
        <Icon className="size-4" />
      </div>
      <div className="min-w-0 flex-1 leading-snug">
        {p.state === 'made' && p.onSave && !gone ? (
          <button
            type="button"
            onClick={p.onSave}
            disabled={p.saving}
            className="block max-w-full cursor-pointer truncate text-left font-medium text-ink hover:underline hover:underline-offset-3 disabled:cursor-default"
          >
            {p.name}
          </button>
        ) : (
          <div
            className={cn('truncate font-medium', p.state === 'made' ? 'text-ink' : 'text-ink-2')}
          >
            {p.name}
          </div>
        )}
        <div className="truncate text-ink-3 text-sm">
          {p.state === 'making' ? (
            <>
              <Busy>{p.now ? `Reading ${p.now}…` : 'Making the file…'}</Busy>
              {p.of ? ` ${p.done ?? 0} of ${many(p.of, 'list')}, ` : ' '}
              {`${many(p.rows, 'row')} so far`}
            </>
          ) : p.state === 'failed' ? (
            <>
              <span className="font-medium text-bad">Failed</span>
              {p.problem ? ` ${p.problem}` : ''}
            </>
          ) : gone ? (
            'Deleted'
          ) : p.saving ? (
            <Busy>Saving…</Busy>
          ) : (
            <>
              {missing.length > 0 && (
                <span
                  className="text-warn"
                  data-tip={missing.map((m) => `${m.name}: ${m.why}`).join('\n')}
                >
                  Not read: {missing.map((m) => m.name).join(', ')}
                  {' · '}
                </span>
              )}
              {[
                ...(isDocument(p.name)
                  ? p.rows
                    ? [many(p.rows, 'row')]
                    : []
                  : p.sheets
                    ? [many(p.sheets, 'sheet'), many(p.rows, 'row')]
                    : []),
                ...(p.size !== undefined && p.size !== null ? [sizeWords(p.size)] : []),
              ].join(' · ')}
            </>
          )}
        </div>
      </div>
      {retry && (
        <Button size="sm" variant="ghost" busy={p.retrying} onClick={p.onRetry}>
          <RefreshCw className="size-3.5" />
          Retry
        </Button>
      )}
    </div>
  )
}
