// A name changed where it shows: a table's on its tab, a module's in the rail, the workspace's. Rename
// on its right-click menu edits it in place, never a double-click (Kenil, 29 Nov: a double-click
// edits a value, not a name); the tick and the cross sit beside the box (L20); Enter and leaving
// the box keep the change, Escape puts it back, as a short list's entry does (editStep, R8). A name the core
// refuses (one another has, one naming a period) stays in the box with the core's words under it;
// leaving the box then puts the name back.
import { PencilLine } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { wordsOf } from '../api.ts'
import { cn } from './cn.ts'
import { Field } from './field.tsx'
import { MenuItem, Popover, useContextMenu } from './popover.tsx'
import { type Edit, editStep } from './shortlist.tsx'
import { SaveCancel } from './yes-no.tsx'

type Step = Parameters<typeof editStep>[1]

export function Renamable({
  name,
  rename,
  className,
  children,
}: {
  name: string
  rename: ((to: string) => Promise<unknown>) | null // none: the name is not changed here
  className?: string // the box's width where it shows
  children: (start: (() => void) | undefined) => ReactNode // the name as shown; start edits it
}) {
  const [edit, setEdit] = useState<Edit>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const step = (s: Step) => {
    const out = editStep(edit, s)
    setEdit(out.edit)
    if (s.type === 'cancel') setProblem(null)
    const words = out.keep?.words
    if (!words || !rename) return
    rename(words).then(
      () => setProblem(null),
      (err) => {
        // kept in the box, so the person changes it rather than typing it again
        setProblem(wordsOf(err))
        setEdit({ key: 'name', words, was: name })
      },
    )
  }
  if (!edit)
    return (
      <>{children(rename ? () => step({ type: 'start', key: 'name', words: name }) : undefined)}</>
    )
  return (
    <span className="relative flex min-w-0 flex-1 items-center gap-1">
      <Field
        autoFocus
        aria-label={`Rename ${name}`}
        value={edit.words}
        className={cn('w-full min-w-0 flex-1 font-sans text-md', className)}
        onChange={(e) => step({ type: 'type', words: e.target.value })}
        onKeyDown={(e) => {
          if (e.key === 'Enter') step({ type: 'keep' })
          if (e.key === 'Escape') step({ type: 'cancel' })
        }}
        onBlur={() => step({ type: problem ? 'cancel' : 'keep' })}
      />
      <SaveCancel onSave={() => step({ type: 'keep' })} onCancel={() => step({ type: 'cancel' })} />
      {problem && (
        <span
          role="alert"
          className="absolute top-full left-0 z-(--z-pop) mt-1 w-full min-w-48 whitespace-normal rounded-md border border-line bg-surface px-2.5 py-1.5 font-sans text-sm text-warn shadow-pop"
        >
          {problem}
        </span>
      )}
    </span>
  )
}

// A page's own title, a row's or a task's: its words are a value, so a double-click edits it in
// place, and Rename on its right-click menu does the same.
export function PageTitle({
  name,
  rename,
  className,
}: {
  name: string
  rename: ((to: string) => Promise<unknown>) | null
  className?: string // its size where it shows
}) {
  const menu = useContextMenu()
  return (
    <h1 className={cn('min-w-0 font-serif text-ink', className)}>
      <Renamable name={name} rename={rename} className="w-full">
        {(start) =>
          start ? (
            <>
              <button
                type="button"
                className="block max-w-full rounded-sm text-left"
                onDoubleClick={start}
                onContextMenu={menu.on.onContextMenu}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === 'F2') start()
                  else menu.on.onKeyDown(e)
                }}
                data-tip="Double-click to change it"
              >
                {name}
              </button>
              <Popover point={menu.point} open={menu.open} onClose={menu.close}>
                <MenuItem
                  onClick={() => {
                    menu.close()
                    start()
                  }}
                >
                  <PencilLine className="size-3.5 text-ink-3" />
                  Rename
                </MenuItem>
              </Popover>
            </>
          ) : (
            <span className="block">{name}</span>
          )
        }
      </Renamable>
    </h1>
  )
}
