// A field: one line of text, a choice, or the composer's words. Focus shows in the accent.

import { ChevronDown, Eye, EyeOff, Plus, Search } from 'lucide-react'
import {
  type ChangeEvent,
  Children,
  type InputHTMLAttributes,
  isValidElement,
  type KeyboardEvent,
  type ReactNode,
  type SelectHTMLAttributes,
  useRef,
  useState,
} from 'react'
import { Refusal, useAct } from './act.tsx'
import { Button } from './button.tsx'
import { cn } from './cn.ts'
import { Choice, type Choices } from './pill.tsx'
import { MenuHeading, MenuItem, MenuLine, Popover } from './popover.tsx'

// The one focus look for a box typed in: its border in the accent and a soft ring around it. A
// box that holds its field (the composer, a search) takes it when anything inside has the focus.
// Everything else the keyboard reaches shows the window's one outline (app.css).
export const FOCUS = 'outline-none focus:border-accent-line focus:ring-3 focus:ring-accent-soft'
export const FOCUS_WITHIN =
  'focus-within:border-accent-line focus-within:ring-3 focus-within:ring-accent-soft'

const FIELD = cn(
  'h-7.5 min-w-0 rounded-md border border-line bg-surface px-2.5 text-ink text-md transition-colors placeholder:text-ink-3',
  FOCUS,
)

export function Field({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(FIELD, className)} {...props} />
}

// A token, a key or a secret pasted in: hidden, with an eye to show it and check it before it is
// saved.
export function SecretField({
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [shown, setShown] = useState(false)
  return (
    <span className={cn('relative inline-flex min-w-0', className)}>
      <input
        autoComplete="off"
        spellCheck={false}
        {...props}
        type={shown ? 'text' : 'password'}
        className={cn(FIELD, 'w-full pr-8')}
      />
      <button
        type="button"
        aria-label={shown ? 'Hide it' : 'Show it'}
        aria-pressed={shown}
        data-tip={shown ? 'Hide it' : 'Show it'}
        onClick={() => setShown((v) => !v)}
        className="absolute inset-y-0 right-0 grid w-8 place-items-center rounded-r-md text-ink-3 hover:text-ink"
      >
        {shown ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
      </button>
    </span>
  )
}

// A token or a key as pasted, without the spaces, line breaks and invisible marks a copy brings
// along: what is shown is what is sent (the core takes them out again).
export const pastedKey = (s: string) => s.replace(/[\s\u200B-\u200D\u2060\uFEFF]/g, '')

type Option = { value: string; label: string; disabled: boolean; group: string | null }

// the <option>s a Select was given, through fragments and lists; an <optgroup>'s under its heading
function optionsOf(children: ReactNode, group: string | null = null): Option[] {
  return Children.toArray(children).flatMap((c): Option[] => {
    if (
      !isValidElement<{
        value?: unknown
        children?: ReactNode
        disabled?: boolean
        label?: string
      }>(c)
    )
      return []
    if (c.type === 'optgroup') return optionsOf(c.props.children, c.props.label ?? null)
    if (c.type !== 'option') return optionsOf(c.props.children, group)
    const label = Children.toArray(c.props.children).join('')
    return [{ value: String(c.props.value ?? label), label, disabled: !!c.props.disabled, group }]
  })
}

// A list longer than this gets the search line at its head (T10: past six).
export const SEARCH_PAST = 6

// The search line at the head of a long list (T10): typing narrows it.
export function SearchLine({ words, onWords }: { words: string; onWords: (w: string) => void }) {
  return (
    <label className="mb-1 flex items-center gap-1.5 border-line border-b px-2 pb-1.5">
      <Search className="size-3.25 text-ink-3" />
      <input
        // biome-ignore lint/a11y/noAutofocus: the list was opened to choose; typing narrows it
        autoFocus
        value={words}
        onChange={(e) => onWords(e.target.value)}
        placeholder="Search"
        aria-label="Search"
        className="min-w-0 flex-1 bg-transparent text-ink text-md outline-none placeholder:text-ink-3"
      />
    </label>
  )
}

// A page's search box (a list's own words narrowed as they are typed): the one look a table's
// search has, the magnifier inside it; Escape clears it.
export function SearchBox({
  words,
  onWords,
  label = 'Search',
}: {
  words: string
  onWords: (w: string) => void
  label?: string
}) {
  return (
    <label
      className={cn(
        'flex h-7.5 w-64 min-w-24 items-center gap-1.75 rounded-md border border-line bg-surface px-2.5 text-ink-3',
        FOCUS_WITHIN,
      )}
    >
      <Search className="size-3.25 shrink-0" />
      <input
        value={words}
        onChange={(e) => onWords(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onWords('')
        }}
        placeholder={label}
        aria-label={label}
        className="min-w-0 flex-1 bg-transparent text-ink text-md outline-none placeholder:text-ink-3"
      />
    </label>
  )
}

export type Adds = { what: string; send: (words: string) => Promise<unknown> }

// Add new… at a list's foot, one part wherever a list can grow: one line naming the new one, sent
// for Alpha to add. Not a <form>: it is drawn inside forms (Add a row, a form view) that would take
// the submit too.
export function AddNew({ adds, onDone }: { adds: Adds; onDone: () => void }) {
  const [asking, setAsking] = useState(false)
  const [ask, setAsk] = useState('')
  const { busy, problem, act } = useAct()
  if (!asking)
    return (
      <MenuItem onClick={() => setAsking(true)}>
        <Plus className="size-3.5 text-ink-3" />
        Add new
      </MenuItem>
    )
  const send = async () => {
    if (!ask.trim() || !(await act(() => adds.send(ask.trim())))) return
    setAsking(false)
    setAsk('')
    onDone()
  }
  return (
    <div className="flex flex-col gap-1.5 p-1">
      <div className="flex items-center gap-1.5">
        <Field
          autoFocus
          value={ask}
          onChange={(e) => setAsk(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation() // a cell's Enter and Escape are not this line's
            if (e.key === 'Enter') {
              e.preventDefault()
              void send()
            }
          }}
          placeholder={`The new ${adds.what}`}
          aria-label={`The new ${adds.what}`}
          className="flex-1"
        />
        <Button
          size="sm"
          variant="primary"
          disabled={busy || !ask.trim()}
          onClick={() => void send()}
        >
          Send
        </Button>
      </div>
      <Refusal words={problem} />
    </div>
  )
}

// One dropdown everywhere (T10): a button that opens a short list, ✓ on the current pick, a search
// line past six, Add new at the foot where the list can grow, and ★ on a line making it the
// default where a default is kept. A field's choices each wear their colour, on the button too (T17). Written as a
// <select> is, <option>s and onChange alike.
export function Select({
  className,
  value,
  defaultValue,
  onChange,
  children,
  disabled,
  'data-tip': tip,
  adds,
  startOpen,
  onDismiss,
  of,
  star,
  itemMenu,
  ...rest
}: Omit<SelectHTMLAttributes<HTMLSelectElement>, 'title'> & {
  // a right-click on a line of the open list: that line's own menu (Delete a saved version); none,
  // or nothing for that line, and the browser's own
  itemMenu?: ((value: string, close: () => void) => ReactNode) | undefined
  'data-tip'?: string | undefined // our tip, never the browser's title: a refusal's words
  of?: Choices | undefined // a field's choices: each line in its own colour
  // the default line, and what a click on a line's ★ does (on the default: stops it being one)
  star?: { value: string | null; onStar: (value: string) => Promise<unknown> } | undefined
  adds?: Adds | undefined // Add new at the list's foot, where a list can grow
  startOpen?: boolean | undefined // opened at once: a cell being changed
  onDismiss?: (() => void) | undefined // closed with no pick: a click away, Escape
}) {
  const options = optionsOf(children)
  const [own, setOwn] = useState(String(defaultValue ?? options[0]?.value ?? ''))
  const now = value === undefined ? own : String(value)
  const [open, setOpen] = useState(!!startOpen)
  const [words, setWords] = useState('')
  const anchor = useRef<HTMLButtonElement>(null)
  const starring = useAct() // a ★ the core refused says why at the list's foot
  const [lineMenu, setLineMenu] = useState<{ value: string; x: number; y: number } | null>(null)
  const close = () => {
    setOpen(false)
    setWords('')
  }
  const dismiss = () => {
    close()
    onDismiss?.()
  }
  const shown = options.filter((o) => o.label.toLowerCase().includes(words.trim().toLowerCase()))
  // the keyboard is the menu's own (ui/popover.tsx): the arrows, Home, End and a letter move
  // between the lines, Return picks, Escape closes; ↓ or ↑ on the button opens it
  const keys = (e: KeyboardEvent) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault()
      setOpen(true)
    }
  }
  const pick = (v: string) => {
    setOwn(v)
    close()
    anchor.current?.focus()
    onChange?.({
      target: { value: v },
      currentTarget: { value: v },
    } as ChangeEvent<HTMLSelectElement>)
  }
  return (
    <>
      <button
        ref={anchor}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={rest['aria-label']}
        data-tip={tip}
        disabled={disabled}
        onClick={() => (open ? dismiss() : setOpen(true))}
        onKeyDown={keys}
        className={cn(
          FIELD,
          'flex items-center gap-1.5 pr-1.5 text-left disabled:opacity-50',
          className,
        )}
      >
        <span className="flex min-w-0 flex-1 truncate">
          {of && now ? (
            <Choice of={of} value={now} />
          ) : (
            ((options.find((o) => o.value === now) ?? options[0])?.label ?? '')
          )}
        </span>
        <ChevronDown className="size-3.5 shrink-0 text-ink-3" />
      </button>
      <Popover anchor={anchor} open={open} onClose={dismiss}>
        <div className="flex max-h-72 min-w-44 flex-col p-1">
          {options.length > SEARCH_PAST && <SearchLine words={words} onWords={setWords} />}
          <div role="menu" className="overflow-y-auto">
            {shown.map((o, i) => [
              o.group && o.group !== shown[i - 1]?.group && (
                <div key={`group:${o.group}`}>
                  {i > 0 && <MenuLine />}
                  <MenuHeading>{o.group}</MenuHeading>
                </div>
              ),
              <MenuItem
                key={o.value}
                checked={o.value === now}
                disabled={o.disabled}
                onClick={() => pick(o.value)}
                onMenu={
                  itemMenu?.(o.value, () => undefined)
                    ? (e) => {
                        e.preventDefault()
                        setLineMenu({ value: o.value, x: e.clientX, y: e.clientY })
                      }
                    : undefined
                }
                star={
                  star && o.value
                    ? {
                        on: star.value === o.value,
                        onClick: () => void starring.act(() => star.onStar(o.value)),
                      }
                    : undefined
                }
              >
                {of && o.value ? <Choice of={of} value={o.value} /> : o.label || '—'}
              </MenuItem>,
            ])}
            {shown.length === 0 && <p className="px-2.5 py-1.5 text-ink-3 text-md">No match.</p>}
          </div>
          {starring.problem && <Refusal words={starring.problem} />}
          {adds && <MenuLine />}
          {adds && <AddNew adds={adds} onDone={dismiss} />}
        </div>
      </Popover>
      {itemMenu && (
        <Popover point={lineMenu} open={!!lineMenu} onClose={() => setLineMenu(null)}>
          <div className="flex min-w-36 flex-col p-1">
            {lineMenu &&
              itemMenu(lineMenu.value, () => {
                setLineMenu(null)
                close()
              })}
          </div>
        </Popover>
      )}
    </>
  )
}
