// A new line typed in place, as a module's rules add one: + opens an empty row at the list's foot,
// Enter or ✓ keeps it (turning while it goes), Escape or ✕ leaves nothing. What the person typed is
// sent as they typed it; nothing is ever put in the box for them (Kenil, 29 Nov).
import { useState } from 'react'
import { Refusal, useAct } from './act.tsx'
import { Field } from './field.tsx'
import { Row } from './list.tsx'
import { SaveCancel } from './yes-no.tsx'

export function NewLine({
  label,
  onKeep,
  onClose,
}: {
  label: string // the box's name, read aloud: "A new way of working"
  onKeep: (words: string) => Promise<unknown>
  onClose: () => void
}) {
  const [words, setWords] = useState('')
  const { busy, problem, act } = useAct()
  const keep = () => {
    if (busy) return
    const w = words.trim()
    if (!w) return onClose()
    void act(() => onKeep(w)).then((ok) => ok && onClose())
  }
  return (
    <Row
      wrap
      title={
        <span className="flex flex-col gap-1 py-2">
          <span className="flex items-center gap-1">
            <Field
              autoFocus
              aria-label={label}
              value={words}
              disabled={busy}
              className="w-full min-w-0 flex-1 text-md"
              onChange={(e) => setWords(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') keep()
                if (e.key === 'Escape') onClose()
              }}
            />
            <SaveCancel busy={busy} onSave={keep} onCancel={onClose} />
          </span>
          <Refusal words={problem} />
        </span>
      }
    />
  )
}
