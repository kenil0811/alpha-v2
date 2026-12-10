// Words with a person or a row mentioned, as a row's notes and its discussion keep them: Markdown,
// each mention a link ([@Ann](person:p_1), [Acme](row:r_1)). In a box the link never shows: a
// mention reads as its name on a soft tag (Kenil, 10 Dec), typing inside one turns it back into
// plain words, and a delete that reaches one takes it whole. Typing @ and a few letters offers
// people and rows from the same finder as ⌘K; a pick (a click, Enter or Tab) puts the tag in place
// of what was typed. MentionWords is how kept words read: Markdown, a mention opening its page.
import type { FoundRow } from '@alpha/core/api'
import {
  type KeyboardEvent,
  type RefObject,
  type TextareaHTMLAttributes,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { api } from '../api.ts'
import { cn } from './cn.ts'
import { FOCUS_WITHIN } from './field.tsx'
import { Popover } from './popover.tsx'

// A mention's link, as it is kept, to where it opens in the window.
export const opens = (url: string) =>
  url.startsWith('person:')
    ? `#/people/${url.slice(7)}`
    : url.startsWith('row:')
      ? `#/row/${url.slice(4)}`
      : /^(https?:|mailto:)/.test(url)
        ? url
        : ''

// Kept words as the box shows them: plain words, and mentions, each its name and its link.
export type Piece = { text: string; link?: string }

// What ⌘K's finder found, as a mention: a person by their page, a row by its own.
export function mentionOf(f: FoundRow): Piece | null {
  const person = /^#\/people\/([\w-]+)$/.exec(f.href)
  if (person) return { text: `@${f.label}`, link: `person:${person[1]}` }
  const row = /^#\/table\/[\w-]+\/([\w-]+)$/.exec(f.href)
  return row ? { text: f.label, link: `row:${row[1]}` } : null
}

// Kept words read: Markdown, mentions as links in the window.
export function MentionWords({ words, className }: { words: string; className?: string }) {
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col gap-2 break-words [&_a]:text-accent [&_a]:hover:underline [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5',
        className,
      )}
    >
      <Markdown
        remarkPlugins={[remarkGfm]}
        urlTransform={opens}
        components={{
          a: ({ href, children }) =>
            href?.startsWith('#') ? (
              <a href={href}>{children}</a>
            ) : (
              <a href={href} target="_blank" rel="noreferrer">
                {children}
              </a>
            ),
        }}
      >
        {words}
      </Markdown>
    </div>
  )
}

const MENTION = /\[([^\]\n]+)\]\(((?:person|row):[\w-]+)\)/g

export function piecesOf(kept: string): Piece[] {
  const out: Piece[] = []
  let from = 0
  for (const m of kept.matchAll(MENTION)) {
    if (m.index > from) out.push({ text: kept.slice(from, m.index) })
    out.push({ text: m[1] as string, link: m[2] as string })
    from = m.index + m[0].length
  }
  if (from < kept.length) out.push({ text: kept.slice(from) })
  return out
}
export const keptOf = (pieces: Piece[]) =>
  pieces.map((p) => (p.link ? `[${p.text}](${p.link})` : p.text)).join('')
export const plainOf = (pieces: Piece[]) => pieces.map((p) => p.text).join('')

// Each mention's place in the plain words.
function placed(pieces: Piece[]): { p: Piece; s: number; e: number }[] {
  let at = 0
  return pieces.map((p) => {
    const s = at
    at += p.text.length
    return { p, s, e: at }
  })
}

// The plain words from start to end taken out and `put` set in their place. A mention wholly
// outside stays; one the range reaches goes.
function splice(pieces: Piece[], start: number, end: number, put: Piece[]): Piece[] {
  const before: Piece[] = []
  const after: Piece[] = []
  for (const { p, s, e } of placed(pieces)) {
    if (p.link) {
      if (e <= start) before.push(p)
      else if (s >= end) after.push(p)
      continue
    }
    if (s < start) before.push({ text: p.text.slice(0, Math.min(e, start) - s) })
    if (e > end) after.push({ text: p.text.slice(Math.max(s, end) - s) })
  }
  const out: Piece[] = []
  for (const p of [...before, ...put, ...after]) {
    const last = out.at(-1)
    if (!p.text) continue
    if (last && !last.link && !p.link) last.text += p.text
    else out.push({ ...p })
  }
  return out
}

// A change typed in the box applied to the pieces: what it took away and put in is read from the
// words before and after, the words after the caret being the ones that stayed. Typing inside a
// mention turns it into plain words; a delete that reaches a mention takes the whole of it. Gives
// the pieces and where the caret goes.
export function typed(
  pieces: Piece[],
  now: string,
  caret: number,
): { pieces: Piece[]; caret: number } {
  const was = plainOf(pieces)
  const c = Math.min(Math.max(0, now.length - caret), was.length)
  const most = Math.min(caret, was.length - c)
  let a = 0
  while (a < most && was[a] === now[a]) a++
  let start = a
  let end = Math.max(a, was.length - c)
  const put = now.slice(a, now.length - c)
  const ps = placed(pieces).map(({ p, s, e }) => {
    if (!p.link) return p
    if (end > start && s < end && e > start) {
      start = Math.min(start, s)
      end = Math.max(end, e)
      return p
    }
    return end === start && s < start && start < e ? { text: p.text } : p
  })
  return { pieces: splice(ps, start, end, [{ text: put }]), caret: start + put.length }
}

// A mention picked in place of the @ and the letters typed: its tag, then a space.
export function picked(
  pieces: Piece[],
  from: number,
  to: number,
  m: Piece,
): { pieces: Piece[]; caret: number } {
  const next = plainOf(pieces)[to]
  const space = next === undefined || !/\s/.test(next)
  return {
    pieces: splice(pieces, from, to, [m, { text: space ? ' ' : '' }]),
    caret: from + m.text.length + 1,
  }
}

// A box that keeps Markdown with mentions and shows each mention as its name on a soft tag, never
// its link; @ offers people and rows. The kept words go in and out as Markdown.
export function MentionBox({
  value,
  onChange,
  onKeyDown,
  boxRef,
  className,
  most = 8,
  ...rest
}: {
  value: string
  onChange: (kept: string) => void
  boxRef?: RefObject<HTMLTextAreaElement | null>
  most?: number // the lines it grows to as words wrap, before it scrolls
  className?: string // the box's own padding and type, the same under the words and in them
} & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange' | 'className'>) {
  const own = useRef<HTMLTextAreaElement>(null)
  const box = boxRef ?? own
  const under = useRef<HTMLDivElement>(null)
  const caret = useRef<number | null>(null)
  const [found, setFound] = useState<FoundRow[]>([])
  const pieces = piecesOf(value)
  const plain = plainOf(pieces)
  // the caret where the change left it, once the box shows the new words; and the box as tall as
  // its words, wrapped lines counted, up to its most
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    if (caret.current !== null && el.value === plain) {
      el.setSelectionRange(caret.current, caret.current)
      caret.current = null
    }
    const s = getComputedStyle(el)
    const line = Number.parseFloat(s.lineHeight) || 20
    const pad = Number.parseFloat(s.paddingTop) + Number.parseFloat(s.paddingBottom)
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, line * most + pad)}px`
  })
  // the @ and the letters being typed, when the caret is on them and they are not in a mention
  const asking = () => {
    const el = box.current
    if (!el) return null
    const before = el.value.slice(0, el.selectionStart)
    const m = /(^|\s)@([^\s@[\]()]{2,})$/.exec(before)
    if (!m) return null
    const at = before.length - (m[2]?.length ?? 0) - 1
    const to = before.length
    if (placed(pieces).some(({ p, s, e }) => p.link && s < to && e > at)) return null
    return { at, to, words: m[2] ?? '' }
  }
  const look = () => {
    const a = asking()
    if (!a) return setFound([])
    api.get<FoundRow[]>(`/api/find?words=${encodeURIComponent(a.words)}`).then(
      (f) => setFound(f.filter((x) => mentionOf(x)).slice(0, 6)),
      () => setFound([]),
    )
  }
  const pick = (f: FoundRow) => {
    const a = asking()
    const m = mentionOf(f)
    setFound([])
    if (!a || !m) return
    const out = picked(pieces, a.at, a.to, m)
    caret.current = out.caret
    onChange(keptOf(out.pieces))
    requestAnimationFrame(() => box.current?.focus())
  }
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // while the finder offers, Enter or Tab picks the first and Escape closes it
    if (found[0] && (e.key === 'Enter' || e.key === 'Tab')) {
      e.preventDefault()
      pick(found[0])
      return
    }
    if (found.length && e.key === 'Escape') {
      e.preventDefault()
      setFound([])
      return
    }
    onKeyDown?.(e)
  }
  const type = 'whitespace-pre-wrap break-words'
  return (
    <div
      className={cn(
        'relative rounded-md border border-line bg-surface',
        FOCUS_WITHIN,
        rest.disabled && 'opacity-60',
      )}
    >
      {/* the tags, drawn under the words at the same place */}
      <div
        ref={under}
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-0 overflow-hidden text-transparent',
          type,
          className,
        )}
      >
        {pieces.map((p, i) =>
          p.link ? (
            <mark key={i} className="rounded-sm bg-accent-soft text-transparent">
              {p.text}
            </mark>
          ) : (
            <span key={i}>{p.text}</span>
          ),
        )}
        {/* a last line break still takes its line */}
        {'​'}
      </div>
      <textarea
        ref={box}
        {...rest}
        value={plain}
        onChange={(e) => {
          const out = typed(pieces, e.target.value, e.target.selectionStart)
          if (plainOf(out.pieces) !== e.target.value) caret.current = out.caret
          onChange(keptOf(out.pieces))
        }}
        onKeyUp={(e) => {
          look()
          rest.onKeyUp?.(e)
        }}
        onKeyDown={onKey}
        onScroll={(e) => {
          if (under.current) under.current.scrollTop = e.currentTarget.scrollTop
        }}
        className={cn(
          'relative block w-full resize-none bg-transparent text-ink outline-none',
          type,
          className,
        )}
      />
      {/* against the window, never clipped by the panel that scrolls (S7) */}
      <Popover anchor={box} open={found.length > 0} onClose={() => setFound([])}>
        {found.map((f) => (
          <button
            key={f.href}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pick(f)}
            className="flex w-72 items-center justify-between gap-3 rounded-sm px-2.5 py-1.5 text-left text-md hover:bg-hover"
          >
            <span className="truncate text-ink">{f.label}</span>
            <span className="shrink-0 text-ink-3 text-sm">{f.hint}</span>
          </button>
        ))}
      </Popover>
    </div>
  )
}
