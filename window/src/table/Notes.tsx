// A row's notes: Markdown, read as it is written, with a person or a row mentioned
// as a link. Write opens a plain text box where a mention shows as its name on a tag; typing @ and
// a few letters offers people and rows to mention, from the same finder as ⌘K (ui/mention.tsx). It saves when you leave the box or
// press Done, so a version is one edit, not a keystroke. No rich-text editor: Markdown is what is
// kept.
import { Pencil } from 'lucide-react'
import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { Button } from '../ui/button.tsx'
import { MentionBox, MentionWords } from '../ui/mention.tsx'
import { Cross } from '../ui/yes-no.tsx'

export function Notes({
  value,
  onSave,
}: {
  value: string
  onSave: ((text: string) => Promise<boolean>) | undefined // none: read only here
}) {
  const [writing, setWriting] = useState(false)
  const [text, setText] = useState(value)
  const box = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (!writing) setText(value)
  }, [value, writing])
  const done = async () => {
    if (text === value) return setWriting(false)
    if (!onSave || (await onSave(text))) setWriting(false)
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      setText(value)
      setWriting(false)
    }
  }
  if (!writing)
    return (
      <div className="flex flex-col gap-2">
        {value.trim() ? <MentionWords words={value} className="text-md leading-relaxed" /> : null}
        {onSave && (
          <Button size="sm" variant="ghost" className="w-fit" onClick={() => setWriting(true)}>
            <Pencil className="size-3.25" />
            {value.trim() ? 'Edit' : 'Write'}
          </Button>
        )}
      </div>
    )
  return (
    <div className="flex flex-col gap-2">
      <MentionBox
        boxRef={box}
        autoFocus
        aria-label="Notes"
        value={text}
        rows={5}
        most={16}
        onChange={setText}
        onKeyDown={onKey}
        onBlur={() => {
          // a pick from the list keeps the box (its press never takes the focus); leaving saves
          setTimeout(() => {
            if (document.activeElement !== box.current) void done()
          }, 150)
        }}
        placeholder="Write here; type @ and a name to mention a person or a row"
        className="px-3 py-2 text-md leading-relaxed"
      />
      <div className="flex gap-2">
        <Button size="sm" variant="primary" onClick={() => void done()}>
          Done
        </Button>
        <Cross
          onClick={() => {
            setText(value)
            setWriting(false)
          }}
        />
      </div>
    </div>
  )
}
