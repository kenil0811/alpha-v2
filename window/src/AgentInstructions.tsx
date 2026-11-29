// An agent's instructions on its page, with what is its own under them: its How to work (what the
// firm wants of a kit's agent, kept through every update; step 4's call 6) and, for a kit's agent
// whose instructions the firm had changed before, those earlier instructions folded beside the
// kit's until the person removes them (call 7).
import type { AgentDetail } from '@alpha/core/api'
import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { CHIEF } from './Agents.tsx'
import { api } from './api.ts'
import { HowToWork } from './HowToWork.tsx'
import { useLayout } from './layout.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { cn } from './ui/cn.ts'
import { Confirm } from './ui/dialog.tsx'
import { FOCUS } from './ui/field.tsx'
import { Info } from './ui/info.tsx'
import { More } from './ui/more.tsx'
import { DeleteItem } from './ui/popover.tsx'
import { tipNow } from './ui/tooltip.tsx'
import { Words } from './ui/words.tsx'
import { SaveCancel } from './ui/yes-no.tsx'

export function AgentInstructions({
  a,
  version,
  onChange,
}: {
  a: AgentDetail
  version: number
  onChange: () => void
}) {
  const kit = a.from.kind === 'kit' ? a.from.name : null
  return (
    <>
      <Instructions
        id={a.id}
        text={a.instructions}
        locked={a.from.kind === 'alpha' ? a.from.name : null}
        kit={kit}
      />
      {a.earlier !== null && <Earlier a={a} onChange={onChange} />}
      <HowToWork version={version} agent={{ id: a.id, name: a.name }} />
    </>
  )
}

// The firm's instructions of before, kept beside the kit's once its kit took them back: folded,
// with Delete, asked first.
function Earlier({ a, onChange }: { a: AgentDetail; onChange: () => void }) {
  const [asking, setAsking] = useState(false)
  const { busy, problem, act } = useAct(onChange)
  return (
    <details className="group/e flex flex-col">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 py-1 text-ink-3 text-sm hover:text-ink [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-3.5 transition-transform group-open/e:rotate-90" />
        Your instructions from before
      </summary>
      <div className="flex flex-col gap-1.5 pl-5">
        <p className="text-ink-3 text-sm">
          Kept beside {a.from.name}’s since its update took them back. The Chief of staff is keeping
          your changes as {a.name}’s How to work; delete these once you are happy.
        </p>
        <div className="text-ink-2 text-md">
          <Words text={a.earlier ?? ''} />
        </div>
        <span>
          <More label="More for your instructions from before" shown disabled={busy}>
            {(close) => (
              <DeleteItem
                onClick={() => {
                  close()
                  setAsking(true)
                }}
              />
            )}
          </More>
        </span>
        <Refusal words={problem} />
      </div>
      <Confirm
        open={asking}
        title="Delete your earlier instructions?"
        yes="Delete them"
        busy={busy}
        done={{ words: 'Deleted.' }}
        onClose={() => setAsking(false)}
        onYes={() =>
          act(() => api.post(`/api/agents/${a.id}/earlier/remove`)).then((ok) => {
            setAsking(false)
            return ok
          })
        }
      >
        {a.name} keeps {a.from.name}’s instructions and its own How to work; these go.
      </Confirm>
    </details>
  )
}

// An agent's instructions: a double-click edits them in place, Escape or ✕ leaving them as they
// were. ✓ never writes them as typed: it sends them to the Chief of staff, which fits them in, or
// asks with a card where they conflict; the person's message is their own words. A kit agent's
// stay its kit's: what the person changed becomes the agent's own How to work, under them (rules
// G1, G2; step 4, call 6). Alpha's own agent's are greyed, and a double-click says why, at the line
// clicked, as a table's fixed value does.
function Instructions({
  id,
  text,
  locked,
  kit,
}: {
  id: string
  text: string
  locked: string | null // Alpha, whose own agent's instructions change only with it
  kit: string | null // the kit a kit agent came with
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const { busy, problem, act } = useAct()
  const { change } = useLayout()
  // a module's agent: its kit's updates replace them, and keep its own How to work
  const keeps = kit
    ? ` They are ${kit}’s, and its updates replace them: what you change is kept as its own How to work, under them, through every update.`
    : ''
  const save = () => {
    if (draft === null || busy) return
    if (!draft.trim() || draft.trim() === text.trim()) return setDraft(null)
    void act(async () => {
      await api.post(`/api/agents/${id}/propose`, { instructions: draft })
      setDraft(null)
      setSent(true)
    })
  }
  return (
    <section className="flex flex-col gap-1.5">
      <h2 className="flex items-center gap-1.5 font-medium font-serif text-ink text-xl">
        Instructions
        <Info
          help={
            locked
              ? `They change with ${locked}. Add to them through its memory or How to work.`
              : `Double-click to change them. ✓ sends your change to the Chief of staff, which fits it in, or asks you where it conflicts.${keeps}`
          }
        />
      </h2>
      {/* where the editor was, so it is in view: what happens now, and the way to watch it */}
      {sent && draft === null && (
        <p className="flex flex-wrap items-center gap-x-2 rounded-md bg-accent-soft px-3 py-2 text-ink text-md">
          {kit
            ? 'Sent to the Chief of staff, which keeps your change as its How to work, or asks you where it conflicts.'
            : 'Sent to the Chief of staff, which changes them, or asks you where they conflict.'}
          <button
            type="button"
            className="text-accent underline underline-offset-3"
            onClick={() => {
              change({ agent: CHIEF })
              window.location.hash = '#/conversation'
            }}
          >
            Open its chat
          </button>
        </p>
      )}
      {draft === null ? (
        // biome-ignore lint/a11y/noStaticElementInteractions: a double-click edits, as a name's does
        <div
          className={cn('text-md', locked && 'text-ink-2')}
          onDoubleClick={(e) => {
            // why, beside the line clicked: the words may run longer than the screen
            if (locked)
              tipNow(
                (e.target as Element).closest('p, li, h1, h2, h3, h4, pre') ?? e.currentTarget,
                `They change only with ${locked}.`,
              )
            else {
              setSent(false)
              setDraft(text)
            }
          }}
        >
          <Words text={text} />
        </div>
      ) : (
        <div className="flex flex-col items-end gap-1.5">
          <textarea
            // biome-ignore lint/a11y/noAutofocus: the double-click asked for it
            autoFocus
            aria-label="Instructions"
            value={draft}
            rows={Math.min(18, Math.max(4, draft.split('\n').length + 1))}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setDraft(null)
            }}
            className={cn(
              'w-full rounded-lg border border-line bg-surface px-3 py-2 text-md text-ink',
              FOCUS,
            )}
          />
          <SaveCancel onSave={save} onCancel={() => setDraft(null)} />
        </div>
      )}
      <Refusal words={problem} />
    </section>
  )
}
