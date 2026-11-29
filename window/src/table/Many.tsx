// Acting on many rows: the ticked rows' bar (set a field on all of them, duplicate them, hide them
// from this list, save them as a list of their own, delete them, untick),
// and a paste waiting for the person's yes.
import type { FieldView, RowView } from '@alpha/core/api'
import { ClipboardPaste, CopyPlus, EyeOff } from 'lucide-react'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { askForNew } from '../ask.ts'
import { Button } from '../ui/button.tsx'
import { Confirm } from '../ui/dialog.tsx'
import { Field, Select } from '../ui/field.tsx'
import { Foot } from '../ui/foot.tsx'
import { Popover } from '../ui/popover.tsx'
import { Cross } from '../ui/yes-no.tsx'
import { ChoiceSelect } from './ChoiceSelect.tsx'
import { useTableName } from './context.ts'
import type { PastePlan } from './Grid.tsx'
import { useGoes } from './goes.ts'
import { TagPicker } from './Tags.tsx'
import { NameForm } from './ViewTabs.tsx'
import { canType, isTags, readValue, rowsGone } from './values.ts'

export function TickedBar({
  tableId,
  rows,
  fields,
  onSet,
  onRemove,
  onClear,
  onDuplicate,
  onHide,
  onSaveList,
  fixed,
}: {
  tableId: string
  rows: RowView[]
  fields: FieldView[]
  onSet: (field: FieldView, value: unknown) => Promise<boolean>
  onRemove: () => Promise<boolean>
  onClear: () => void
  onDuplicate?: ((rows: RowView[]) => Promise<boolean>) | undefined // none: copied on their own pages
  onHide: () => void // out of this list: its Save keeps it so (T3)
  onSaveList: (name: string) => void // a new list keeping exactly these rows (T1's Save as new list)
  fixed?: string | undefined // why these rows cannot be deleted here (a mirror's, rules D8)
}) {
  const [setting, setSetting] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [naming, setNaming] = useState(false)
  const listAnchor = useRef<HTMLButtonElement>(null)
  const goes = useGoes(tableId, removing ? rows.map((r) => r.id) : null)
  const setAnchor = useRef<HTMLButtonElement>(null)
  const n = rows.length
  // Escape lets go of the ticked rows, unless it is closing a menu or a dialog, or leaving a box
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (
        e.key !== 'Escape' ||
        e.defaultPrevented ||
        t.closest('input, textarea, select, [contenteditable=true]') ||
        document.querySelector('[data-popover], dialog[open]')
      )
        return
      e.preventDefault() // used here: the screen's own Escape leaves it
      onClear()
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [onClear])
  return (
    <div className="flex items-center gap-2 rounded-md bg-accent-soft py-0.5 pr-1 pl-3 text-accent text-md">
      <span className="font-medium">{n} selected</span>
      <Button
        aria-expanded={setting}
        ref={setAnchor}
        size="sm"
        variant="ghost"
        onClick={() => setSetting((o) => !o)}
      >
        Set
      </Button>
      {onDuplicate && (
        <Button
          size="sm"
          variant="ghost"
          data-tip="Each ticked row becomes a new row"
          onClick={() => void onDuplicate(rows).then((ok) => ok && onClear())}
        >
          <CopyPlus className="size-3.5" />
          Duplicate {n === 1 ? 'the row' : `${n} rows`}
        </Button>
      )}
      <Button
        size="sm"
        variant="ghost"
        data-tip="Take them out of this list; Save keeps it so"
        onClick={() => {
          onHide()
          onClear()
        }}
      >
        <EyeOff className="size-3.5" />
        Hide
      </Button>
      <Button
        ref={listAnchor}
        size="sm"
        variant="ghost"
        aria-expanded={naming}
        data-tip="A new list that keeps exactly these rows"
        onClick={() => setNaming(true)}
      >
        Save as a list
      </Button>
      <Popover anchor={listAnchor} open={naming} onClose={() => setNaming(false)}>
        <NameForm
          start=""
          label="Save"
          onSave={(name) => {
            setNaming(false)
            onSaveList(name)
            onClear()
          }}
        />
      </Popover>
      <span data-tip={fixed}>
        <Button size="sm" variant="ghost" disabled={!!fixed} onClick={() => setRemoving(true)}>
          Delete
        </Button>
      </span>
      <Cross onClick={onClear} />
      <Popover anchor={setAnchor} open={setting} onClose={() => setSetting(false)}>
        <SetForm
          fields={fields.filter((f) => canType(f))}
          count={n}
          onSet={async (f, v) => {
            if (await onSet(f, v)) setSetting(false)
          }}
        />
      </Popover>
      <Confirm
        open={removing}
        title={`Delete ${n === 1 ? 'this row' : `these ${n} rows`}?`}
        yes="Delete"
        done={rowsGone(n)}
        onYes={onRemove}
        onClose={() => setRemoving(false)}
      >
        {goes}
      </Confirm>
    </div>
  )
}

function SetForm({
  fields,
  count,
  onSet,
}: {
  fields: FieldView[]
  count: number
  onSet: (f: FieldView, value: unknown) => void
}) {
  const table = useTableName()
  const [slug, setSlug] = useState(fields[0]?.slug ?? '')
  const [typed, setTyped] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const field = fields.find((f) => f.slug === slug)
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!field) return
    const read = readValue(field, typed)
    if ('problem' in read) return setProblem(read.problem)
    onSet(field, read.value)
  }
  return (
    <form onSubmit={save} className="flex w-68 flex-col gap-2 p-1.5">
      <div className="font-medium text-ink">
        Set a field on {count} row{count === 1 ? '' : 's'}
      </div>
      <Select
        value={slug}
        onChange={(e) => {
          setSlug(e.target.value)
          setTyped('')
          setProblem(null)
        }}
        aria-label="Which field"
      >
        {fields.map((f) => (
          <option key={f.id} value={f.slug}>
            {f.name}
          </option>
        ))}
      </Select>
      {field && isTags(field) ? (
        <TagPicker field={field} typed={typed} onTyped={setTyped} />
      ) : field?.kind === 'choice' ? (
        <ChoiceSelect
          of={field}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          aria-label="The value to set"
          adds={
            table
              ? { what: 'choice', send: (w) => askForNew({ table: table, field: field.name }, w) }
              : undefined
          }
        >
          <option value="">Empty</option>
          {field.choices.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </ChoiceSelect>
      ) : (
        <Field
          value={typed}
          type={field?.kind === 'date' ? 'date' : 'text'}
          placeholder="Empty clears it"
          aria-label="The value to set"
          onChange={(e) => {
            setTyped(e.target.value)
            setProblem(null)
          }}
        />
      )}
      {problem && <div className="text-bad text-sm">{problem}</div>}
      <Foot>
        <Button type="submit" size="sm" variant="primary" disabled={!field}>
          Set it, as yours
        </Button>
      </Foot>
    </form>
  )
}

export function PasteBar({
  plan,
  onYes,
  onNo,
}: {
  plan: PastePlan
  onYes: () => void
  onNo: () => void
}) {
  const cells = [...plan.set, ...plan.add].reduce((n, r) => n + Object.keys(r.values).length, 0)
  const ready = cells > 0 && plan.problems.length === 0
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2 rounded-md bg-accent-soft py-0.5 pr-1 pl-3 text-md">
      <ClipboardPaste className="size-4 shrink-0 text-accent" />
      <span className="min-w-0 flex-1 truncate text-ink">
        {plan.problems.length > 0
          ? `This paste can’t go in: ${plan.problems.slice(0, 2).join(' ')}${plan.problems.length > 2 ? ` And ${plan.problems.length - 2} more.` : ''}`
          : `${plan.fill ? 'Fill' : 'Paste'} ${cells} value${cells === 1 ? '' : 's'} into ${plan.set.length} row${plan.set.length === 1 ? '' : 's'}${plan.add.length ? `, and add ${plan.add.length} new row${plan.add.length === 1 ? '' : 's'}` : ''}? Each value will be yours.`}
        {plan.skipped.length > 0 &&
          ` ${plan.skipped.join(', ')} ${plan.skipped.length === 1 ? 'is' : 'are'} set by asking Alpha, so ${plan.skipped.length === 1 ? 'it is' : 'they are'} left out.`}
      </span>
      {ready && (
        <Button size="sm" variant="primary" onClick={onYes}>
          {plan.fill ? 'Fill' : 'Paste'}
        </Button>
      )}
      <Cross label={ready ? 'Cancel' : 'Close'} onClick={onNo} />
    </div>
  )
}
