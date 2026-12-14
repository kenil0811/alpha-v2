// Files given with words, wherever the Module builder is told something (New module's box, an
// answer to its question, a change to its brief or to what is Ready; Kenil, 12 Dec): a paperclip
// that says what it does, each file then a tag with its ✕, dropped or pasted as well as picked. A
// file is kept as any file is, and goes to the builder by its id behind the person's words; the
// window shows it by its name and never the id.
import { Paperclip } from 'lucide-react'
import {
  type ClipboardEvent,
  createContext,
  type DragEvent,
  type ReactNode,
  useRef,
  useState,
} from 'react'
import { api } from './api.ts'
import { openLink } from './opened.ts'
import { Button, IconButton } from './ui/button.tsx'
import { carriesFiles, dropped } from './ui/drop-zone.tsx'
import { Tag } from './ui/tag.tsx'

export interface Brought {
  name: string
  hash: string
}

const LED_BY = '\n\nFiles I brought in (open each by its id): '

// What the builder is told: the person's words, and each file brought in by its name and its id,
// which the file tool opens exactly (two files can share a name).
export const askFor = (words: string, files: Brought[]) =>
  `${words.trim()}${
    files.length ? `${LED_BY}${files.map((f) => `${f.name}, id ${f.hash}`).join('; ')}` : ''
  }`

// The same read back: the words as the person wrote them, and the files.
export function broughtIn(said: string): { words: string; files: Brought[] } {
  const at = said.indexOf(LED_BY)
  if (at < 0) return { words: said, files: [] }
  const [list = '', ...rest] = said.slice(at + LED_BY.length).split('\n')
  const files = [...list.matchAll(/(.+?), id (\w+)(?:; |$)/g)].map((m) => ({
    name: m[1] as string,
    hash: m[2] as string,
  }))
  return { words: [said.slice(0, at), ...rest].join('\n').trim(), files }
}

export interface Attached {
  files: Brought[]
  busy: boolean
  problem: string | null
  bring: (picked: File[]) => Promise<void>
  drop: (hash: string) => void
}

// The files attached so far. One that is not kept as a file (a module sent as one) is `other`'s.
export function useAttached(other?: (f: File) => Promise<boolean>): Attached {
  const [files, setFiles] = useState<Brought[]>([])
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const bring = async (picked: File[]) => {
    setBusy(true)
    setProblem(null)
    for (const f of picked) {
      if (await other?.(f)) continue
      await api.upload(f).then(
        ({ name, hash }) => setFiles((x) => [...x.filter((y) => y.hash !== hash), { name, hash }]),
        () => setProblem(`${f.name} did not go in.`),
      )
    }
    setBusy(false)
  }
  const drop = (hash: string) => setFiles((x) => x.filter((f) => f.hash !== hash))
  return { files, busy, problem, bring, drop }
}

// Whether what is being answered takes files: everything asked in a build does.
export const Attaches = createContext(false)

// What a box needs to take files dropped or pasted on it, beside its paperclip.
export const taking = (to: Attached) => ({
  onDragOver: (e: DragEvent) => {
    if (carriesFiles(e)) e.preventDefault()
  },
  onDrop: (e: DragEvent) => {
    const picked = dropped(e)
    if (!picked.length) return
    e.preventDefault()
    e.stopPropagation() // the window's own drop does not take it too
    void to.bring(picked)
  },
  // a paste that brought files (a screenshot), never words
  onPaste: (e: ClipboardEvent) => {
    const picked = [...e.clipboardData.files]
    if (!picked.length) return
    e.preventDefault()
    void to.bring(picked)
  },
})

const TAKES = 'A specification, a sheet, a picture: PDF, Word, Excel, text or an image'

export function AttachButton({ to, small = false }: { to: Attached; small?: boolean }) {
  const pick = useRef<HTMLInputElement>(null)
  const press = () => pick.current?.click()
  return (
    <>
      {small ? (
        <IconButton label="Attach files" disabled={to.busy} onClick={press}>
          <Paperclip className="size-4" />
        </IconButton>
      ) : (
        <Button busy={to.busy} data-tip={TAKES} onClick={press}>
          <Paperclip className="size-4" />
          Attach files
        </Button>
      )}
      <input
        ref={pick}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files?.length) void to.bring([...e.target.files])
          e.target.value = ''
        }}
      />
    </>
  )
}

export function AttachedFiles({ to }: { to: Attached }) {
  if (!to.files.length && !to.problem) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {to.files.map((f) => (
        <Tag key={f.hash} drop={`Leave ${f.name} out`} onDrop={() => to.drop(f.hash)}>
          {f.name}
        </Tag>
      ))}
      {to.problem && <span className="text-bad text-sm">{to.problem}</span>}
    </div>
  )
}

// What was said with files, as the window shows it: the words, then each file by its name, which
// opens it beside the page.
export function Said({
  text,
  children,
}: {
  text: string
  children?: (words: string) => ReactNode
}) {
  const { words, files } = broughtIn(text)
  return (
    <>
      {children ? children(words) : words}
      {files.map((f) => (
        <button
          key={f.hash}
          type="button"
          className="ml-1.5 inline-flex max-w-full items-center gap-1 align-bottom text-ink-2 hover:text-ink hover:underline"
          onClick={() => openLink(`#/file/${f.hash}`)}
        >
          <Paperclip className="size-3 shrink-0" />
          <span className="truncate">{f.name}</span>
        </button>
      ))}
    </>
  )
}
