import type { FieldView } from '@alpha/core/api'
import { type FormEvent, useState } from 'react'
import { api, Problem } from '../api.ts'
import { Button } from '../ui/button.tsx'
import { FOCUS } from '../ui/field.tsx'
import { Foot } from '../ui/foot.tsx'

// The person's own sentence on what a field means: theirs from then on, so a kit's update or
// Alpha's guess never writes over it (the semantic layer).
export function AboutEditor({
  tableId,
  field,
  onDone,
}: {
  tableId: string
  field: FieldView
  onDone: () => void
}) {
  const [about, setAbout] = useState(field.about ?? '')
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const save = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setProblem(null)
    try {
      await api.post(`/api/tables/${tableId}/about`, {
        field: field.id,
        about: about.trim() || null,
      })
      onDone()
    } catch (err) {
      setProblem(err instanceof Problem ? err.message : 'The sentence was not kept.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={save} className="flex w-72 flex-col gap-2 p-3">
      <label className="text-ink-2 text-sm" htmlFor={`about-${field.id}`}>
        What {field.name} means, in a sentence
      </label>
      <textarea
        id={`about-${field.id}`}
        value={about}
        onChange={(e) => setAbout(e.target.value)}
        rows={3}
        maxLength={300}
        className={`rounded-sm border border-line bg-surface px-2 py-1.5 text-md text-ink ${FOCUS}`}
      />
      {problem && <div className="text-bad text-sm">{problem}</div>}
      <Foot onCancel={onDone}>
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? 'Keeping…' : 'Keep'}
        </Button>
      </Foot>
    </form>
  )
}
