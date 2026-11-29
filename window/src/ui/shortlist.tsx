// One control for short lists: Add on the heading, ⋮ › Delete on an entry when it is hovered or
// focused (asked first in our own pop-up, R3), and a double-click edits it in place with the tick
// and the cross beside it, Enter keeping the change and Escape putting it back, as a saved list is
// renamed. Add opens a new entry typed in place, kept as typed with ✓ (Kenil, 29 Nov: nothing put
// in a chat box for the person). An entry that is fixed here (a kit's own line) has neither: a
// double-click says why, and its own controls stand in their place.
import { Plus } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Refusal, useAct } from './act.tsx'
import { Button } from './button.tsx'
import { Confirm } from './dialog.tsx'
import { Failed } from './failed.tsx'
import { Field } from './field.tsx'
import { List, Row } from './list.tsx'
import { More } from './more.tsx'
import { NewLine } from './new-line.tsx'
import { DeleteItem } from './popover.tsx'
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
  remove,
  failed,
  onRetry,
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
  controlsOf?: (item: T) => ReactNode // its own controls at the row's right (a switch)
  dimmed?: (item: T) => boolean // greyed: switched off
  failed?: string | null // the list did not load: Failed with Retry in its place
  onRetry?: () => void
  remove: {
    title: string
    yes: string
    done: string // the notice once it is gone
    undo?: (item: T) => void // Undo in that notice, bringing it back
    what: (item: T) => ReactNode
    run: (item: T) => Promise<unknown>
  }
}) {
  const [edit, setEdit] = useState<Edit>(null)
  const [adding, setAdding] = useState(false)
  const [asking, setAsking] = useState<string | null>(null)
  const { busy, on, problem, act } = useAct()
  const asked = items?.find((i) => keyOf(i) === asking)
  const step = (s: Step) => {
    const out = editStep(edit, s)
    setEdit(out.edit)
    const item = out.keep && items?.find((i) => keyOf(i) === out.keep?.key)
    if (out.keep && item && onEdit) void act(() => onEdit(item, out.keep?.words ?? ''), keyOf(item))
  }
  return (
    <Section
      title={title}
      {...(about ? { about } : {})}
      action={
        <Button size="sm" aria-label={addLabel} onClick={() => setAdding(true)}>
          <Plus className="size-3.5" />
          Add
        </Button>
      }
    >
      {failed && onRetry && <Failed words={failed} onRetry={onRetry} />}
      {((items && items.length > 0) || adding) && (
        <List>
          {(items ?? []).map((item) => {
            const key = keyOf(item)
            const editing = edit?.key === key
            const why = fixed?.(item) ?? null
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
                {...(subOf ? { sub: subOf(item) } : {})}
                actions={
                  <>
                    {on === key && <Refusal words={problem} />}
                    {controlsOf?.(item)}
                    {!why && (
                      <More label={`More for “${wordsOf(item)}”`} disabled={busy}>
                        {(close) => (
                          <DeleteItem
                            onClick={() => {
                              close()
                              setAsking(key)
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
          {adding && <NewLine label={addLabel} onKeep={onAdd} onClose={() => setAdding(false)} />}
        </List>
      )}
      <Confirm
        open={!!asked}
        title={remove.title}
        yes={remove.yes}
        done={{
          words: remove.done,
          ...(asked && remove.undo ? { undo: () => remove.undo?.(asked) } : {}),
        }}
        busy={busy}
        onClose={() => setAsking(null)}
        onYes={() => {
          setAsking(null)
          return asked ? act(() => remove.run(asked), keyOf(asked)) : false
        }}
      >
        {asked ? remove.what(asked) : null}
      </Confirm>
    </Section>
  )
}
