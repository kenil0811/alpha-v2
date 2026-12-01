// One control for short lists: Add on the heading, ⋮ › Delete on an entry when it is hovered or
// focused (at once, with Undo at the foot: R3), and a double-click edits it in place with the tick
// and the cross beside it, Enter keeping the change and Escape putting it back, as a saved list is
// renamed. Add opens a new entry typed in place, kept as typed with ✓ (Kenil, 29 Nov: nothing put
// in a chat box for the person). An entry that is fixed here (a kit's own line) has neither: a
// double-click says why, and its own controls stand in their place. An entry's own lines (a
// memory's Make private) sit in its ⋮ above Delete, each said at the foot with Undo, or opening a
// small form under the entry (a memory's Set expiry date…); a right-click opens the same menu (T6),
// and a refusal shows under the entry, never beside its controls.
import { Plus } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Refusal, useAct } from './act.tsx'
import { Button } from './button.tsx'
import { Failed } from './failed.tsx'
import { Field } from './field.tsx'
import { List, Row } from './list.tsx'
import { More } from './more.tsx'
import { NewLine } from './new-line.tsx'
import { notify } from './notice.tsx'
import { DeleteItem, MenuItem, MenuLine, Popover } from './popover.tsx'
import { Section } from './section.tsx'
import { tipNow } from './tooltip.tsx'
import { SaveCancel } from './yes-no.tsx'

export type Edit = { key: string; words: string; was: string } | null
type Step =
  | { type: 'start'; key: string; words: string }
  | { type: 'type'; words: string }
  | { type: 'keep' }
  | { type: 'cancel' }

// What a keystroke does to an edit in place: kept only when it changed and is not empty.
export function editStep(
  edit: Edit,
  step: Step,
): { edit: Edit; keep?: { key: string; words: string } } {
  if (step.type === 'start') return { edit: { key: step.key, words: step.words, was: step.words } }
  if (!edit || step.type === 'cancel') return { edit: null }
  if (step.type === 'type') return { edit: { ...edit, words: step.words } }
  const words = edit.words.trim()
  return words && words !== edit.was
    ? { edit: null, keep: { key: edit.key, words } }
    : { edit: null }
}

export type ListLine = { label: string } & (
  | { done: string; run: () => Promise<unknown>; undo: () => void }
  | {
      opens: (close: () => void, act: (fn: () => Promise<unknown>) => Promise<boolean>) => ReactNode
    }
)

export function ShortList<T>({
  title,
  about,
  items,
  keyOf,
  wordsOf,
  subOf,
  lead,
  addLabel,
  onAdd,
  onEdit,
  fixed,
  controlsOf,
  dimmed,
  linesOf,
  remove,
  failed,
  onRetry,
  bare,
}: {
  title: string
  about?: string
  items: T[] | null
  keyOf: (item: T) => string
  wordsOf: (item: T) => string
  subOf?: (item: T) => ReactNode
  lead?: (item: T) => ReactNode
  addLabel: string // "Add an instruction": the button's name, read aloud and on hover
  onAdd: (words: string) => Promise<unknown> // a new entry, as typed
  onEdit?: (item: T, words: string) => Promise<unknown> // none: the entry is not edited in place
  fixed?: (item: T) => string | null // why this entry is not changed or deleted here
  // its own controls at the row's right (a switch); what they do goes through act, so a refusal
  // shows under the entry
  controlsOf?: (item: T, act: (fn: () => Promise<unknown>) => Promise<boolean>) => ReactNode
  // its own lines in ⋮ and on a right-click, above Delete: each done at once, Undo at the foot, or
  // opening a small form under the entry, which acts through act and closes itself
  linesOf?: (item: T) => ListLine[]
  dimmed?: (item: T) => boolean // greyed: switched off
  failed?: string | null // the list did not load: Failed with Retry in its place
  onRetry?: () => void
  bare?: boolean // no heading of its own: its Add sits at its foot
  // a line deletes at once, no question first: the notice at the foot says so, with Undo
  // (ui-rules R3: what can be undone is not asked)
  remove: {
    done: string // the notice once it is gone
    undo: (item: T) => void // Undo in that notice, bringing it back
    run: (item: T) => Promise<unknown>
  }
}) {
  const [edit, setEdit] = useState<Edit>(null)
  const [adding, setAdding] = useState(false)
  const [menu, setMenu] = useState<{ key: string; x: number; y: number } | null>(null)
  const [opened, setOpened] = useState<{ key: string; label: string } | null>(null)
  const { busy, on, problem, act } = useAct()
  // its menu's lines, in ⋮ or at a right-click: its own, then Delete, last
  const lines = (item: T, close: () => void) => {
    const key = keyOf(item)
    const own = linesOf?.(item) ?? []
    return (
      <>
        {own.map((l) => (
          <MenuItem
            key={l.label}
            onClick={() => {
              close()
              if ('opens' in l) setOpened({ key, label: l.label })
              else void act(l.run, key).then((ok) => ok && notify({ words: l.done, undo: l.undo }))
            }}
          >
            {l.label}
          </MenuItem>
        ))}
        {own.length > 0 && <MenuLine />}
        <DeleteItem
          onClick={() => {
            close()
            void act(() => remove.run(item), key).then(
              (ok) => ok && notify({ words: remove.done, undo: () => remove.undo(item) }),
            )
          }}
        />
      </>
    )
  }
  const menuItem = menu && items?.find((i) => keyOf(i) === menu.key)
  const step = (s: Step) => {
    const out = editStep(edit, s)
    setEdit(out.edit)
    const item = out.keep && items?.find((i) => keyOf(i) === out.keep?.key)
    if (out.keep && item && onEdit) void act(() => onEdit(item, out.keep?.words ?? ''), keyOf(item))
  }
  const add = (
    <Button size="sm" aria-label={addLabel} onClick={() => setAdding(true)}>
      <Plus className="size-3.5" />
      Add
    </Button>
  )
  const body = (
    <>
      {failed && onRetry && <Failed words={failed} onRetry={onRetry} />}
      {((items && items.length > 0) || adding) && (
        <List>
          {(items ?? []).map((item) => {
            const key = keyOf(item)
            const editing = edit?.key === key
            const why = fixed?.(item) ?? null
            // the small form a line opened under this entry, if one is open
            const form =
              opened?.key === key
                ? linesOf?.(item).find((l) => l.label === opened.label && 'opens' in l)
                : undefined
            return (
              <Row
                key={key}
                {...(dimmed?.(item) ? { className: 'opacity-60' } : {})}
                {...(lead ? { lead: lead(item) } : {})}
                title={
                  editing ? (
                    <span className="flex items-center gap-1">
                      <Field
                        autoFocus
                        className="min-w-0 flex-1"
                        aria-label={`Change “${wordsOf(item)}”`}
                        value={edit.words}
                        onChange={(e) => step({ type: 'type', words: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') step({ type: 'keep' })
                          if (e.key === 'Escape') step({ type: 'cancel' })
                        }}
                        onBlur={() => step({ type: 'keep' })}
                      />
                      <SaveCancel
                        busy={busy}
                        onSave={() => step({ type: 'keep' })}
                        onCancel={() => step({ type: 'cancel' })}
                      />
                    </span>
                  ) : (
                    <span
                      className="whitespace-normal font-normal"
                      {...(why
                        ? {
                            onDoubleClick: (e: { currentTarget: Element }) =>
                              tipNow(e.currentTarget, why),
                          }
                        : onEdit
                          ? {
                              'data-tip': 'Double-click to change it',
                              onDoubleClick: () =>
                                step({ type: 'start', key, words: wordsOf(item) }),
                            }
                          : {})}
                    >
                      {wordsOf(item)}
                    </span>
                  )
                }
                {...(subOf || (on === key && problem)
                  ? {
                      sub: (
                        <>
                          {subOf?.(item)}
                          {on === key && problem && (
                            <div>
                              <Refusal words={problem} />
                            </div>
                          )}
                        </>
                      ),
                    }
                  : {})}
                {...(why
                  ? {}
                  : {
                      onContextMenu: (e: {
                        preventDefault: () => void
                        clientX: number
                        clientY: number
                      }) => {
                        e.preventDefault()
                        setMenu({ key, x: e.clientX, y: e.clientY })
                      },
                    })}
                actions={
                  <>
                    {controlsOf?.(item, (fn) => act(fn, key))}
                    {!why && (
                      <More label={`More for “${wordsOf(item)}”`} disabled={busy}>
                        {(close) => lines(item, close)}
                      </More>
                    )}
                  </>
                }
              >
                {form && 'opens' in form && (
                  <div className="px-4 pb-3">
                    {form.opens(
                      () => setOpened(null),
                      (fn) => act(fn, key),
                    )}
                  </div>
                )}
              </Row>
            )
          })}
          {adding && <NewLine label={addLabel} onKeep={onAdd} onClose={() => setAdding(false)} />}
        </List>
      )}
      <Popover point={menu} open={!!menuItem} onClose={() => setMenu(null)}>
        {menuItem && lines(menuItem, () => setMenu(null))}
      </Popover>
    </>
  )
  // inside a part that has its own heading (a row page's block): Add at the list's foot, alone
  // while it is empty
  return bare ? (
    <div className="flex flex-col items-start gap-2 [&>*:not(button)]:self-stretch">
      {body}
      {!adding && add}
    </div>
  ) : (
    <Section title={title} {...(about ? { about } : {})} action={add}>
      {body}
    </Section>
  )
}
