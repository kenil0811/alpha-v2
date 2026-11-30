// The window's own editors over what a page drew (PageView.tsx): a row's value in the table's
// in-place editor, and a made tab's value in a box of its own, both ending on the tick and cross.
import type { FieldView, RowView } from '@alpha/core/api'
import { useState } from 'react'
import { EditCell } from './table/EditCell.tsx'
import { SaveCancel } from './ui/yes-no.tsx'

// Where a value is drawn in the page's frame, as the page measured it.
export type Box = { x: number; y: number; w: number; h: number }

// The window's own editor over a value the page drew: the table's in-place editor (T4) on the
// field's whole value, written as the page shows it ($31,900), with its tick and cross (L13), as
// wide as the value or wider, from the value's left edge, kept inside the frame; the tick, Enter or leaving saves what the person typed, the cross
// or Escape leaves it. A refusal shows under it.
export function InPlace({
  editing,
  refused,
  onDone,
}: {
  editing: { field: FieldView; row: RowView; box: Box }
  refused: string | null
  onDone: (value: unknown) => Promise<boolean>
}) {
  const { field, row, box } = editing
  // the box, then its tick and cross (L13): as wide as the value or wider
  const width = Math.max(box.w + 96, 240)
  // from the value's left edge, as a page draws its values (a stat's figure, a line's words)
  const from = box.x - 8
  return (
    <div
      className="absolute z-(--z-raised) flex flex-col gap-1"
      style={{
        top: Math.max(0, box.y + box.h / 2 - 19),
        left: `max(0px, min(${from}px, calc(100% - ${width}px)))`,
        width,
      }}
    >
      <div className="rounded-md bg-surface p-1 shadow-pop">
        <EditCell field={field} value={row.values[field.slug]} onDone={onDone} pair />
      </div>
      {refused && (
        <p className="rounded-md bg-surface px-2 py-1 text-bad text-sm shadow-pop">{refused}</p>
      )}
    </div>
  )
}

// A made tab's value edited in place, over where the page drew it (words or a figure, typed as it
// shows): a box as wide as it, with its tick and cross (L13); the tick, Enter or leaving the box
// keeps it as the person's draft, the cross or Escape leaves it.
export function WordsInPlace({
  box,
  start,
  onDone,
}: {
  box: Box
  start: string
  onDone: (text: string | undefined) => Promise<void>
}) {
  const [text, setText] = useState(start)
  // the words' width and the tick and cross beside them, never wider than the page
  const width = `min(${Math.max(box.w + 16, 320) + 72}px, 100%)`
  return (
    <div
      className="absolute z-(--z-raised) flex items-start gap-1.5 rounded-md bg-surface p-1 shadow-pop"
      style={{
        top: Math.max(0, box.y - 6),
        left: `max(0px, min(${box.x - 8}px, calc(100% - ${width})))`,
        width,
      }}
    >
      <textarea
        // biome-ignore lint/a11y/noAutofocus: the box opens where the person double-clicked, to type in
        autoFocus
        onFocus={(e) => e.currentTarget.select()}
        aria-label="Words"
        value={text}
        rows={Math.max(1, Math.ceil(box.h / 22))}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => void onDone(text)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            void onDone(undefined)
          }
          // Enter keeps it, as every box edited in place; Shift+Enter starts a new line in words
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            void onDone(text)
          }
        }}
        className="min-w-0 flex-1 resize-none rounded-md bg-surface px-2.5 py-1.5 text-ink text-md outline-none ring-2 ring-accent ring-inset"
      />
      <SaveCancel onSave={() => void onDone(text)} onCancel={() => void onDone(undefined)} />
    </div>
  )
}
