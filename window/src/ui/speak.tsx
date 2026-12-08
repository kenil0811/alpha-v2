// The mic in a message box (the 8 Dec plan, step 2): in Alpha's Mac app only, whose listener turns
// speech into words on the Mac (desktop/src/listen.rs). Press it to listen, press again for the
// words, which land in the box where the caret was, as if typed: the person reads them and sends.
// Nothing is sent by speaking. Esc drops what was heard. In a browser tab or on a server Alpha it
// is not there. A refusal (the microphone not allowed, no words for the Mac's language) is said
// where the box says things.
import { Mic } from 'lucide-react'
import { type RefObject, useEffect, useRef, useState } from 'react'
import { inMacApp, macCall } from '../macApp.ts'
import { Busy } from './busy.tsx'
import { IconButton } from './button.tsx'
import { cn } from './cn.ts'

type Heard = { ok: boolean; text?: string; problem?: string }
type Speaking = 'idle' | 'starting' | 'listening' | 'reading'

// The box's words with what was heard put where the caret was, a space either side where needed.
export function spokenInto(
  words: string,
  at: { start: number; end: number },
  heard: string,
): { words: string; caret: number } {
  const said = heard.trim()
  if (!said) return { words, caret: at.end }
  const before = words.slice(0, at.start)
  const after = words.slice(at.end)
  const lead = before && !/\s$/.test(before) ? ' ' : ''
  const tail = after && !/^\s/.test(after) ? ' ' : ''
  const put = `${before}${lead}${said}${tail}`
  return { words: put + after, caret: put.length }
}

export function Speak({
  area,
  words,
  setWords,
  onProblem,
  className,
}: {
  area: RefObject<HTMLTextAreaElement | HTMLInputElement | null>
  words: string
  setWords: (w: string) => void
  onProblem: (p: string) => void
  className?: string
}) {
  const [state, setState] = useState<Speaking>('idle')
  // the caret when listening began, and the box's words as they are when the words come back
  const at = useRef({ start: 0, end: 0 })
  const latest = useRef(words)
  latest.current = words
  const listening = state === 'listening' || state === 'starting'
  const cancel = () => {
    void macCall('listen_cancel').catch(() => undefined)
    setState('idle')
  }
  // Esc drops what was heard; leaving the screen does too
  useEffect(() => {
    if (!listening) return
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      cancel()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  })
  useEffect(
    () => () => {
      if (inMacApp()) void macCall('listen_cancel').catch(() => undefined)
    },
    [],
  )
  if (!inMacApp()) return null
  const press = async () => {
    if (state === 'idle') {
      const el = area.current
      at.current = {
        start: el?.selectionStart ?? words.length,
        end: el?.selectionEnd ?? words.length,
      }
      setState('starting')
      const r = await macCall<Heard>('listen_start').catch(() => null)
      if (r?.ok) return setState('listening')
      setState('idle')
      onProblem(r?.problem ?? 'Alpha could not listen.')
      return
    }
    if (state !== 'listening') return
    setState('reading')
    const r = await macCall<Heard>('listen_stop').catch(() => null)
    setState('idle')
    if (!r?.ok) return onProblem(r?.problem ?? 'Your words did not come back.')
    const put = spokenInto(latest.current, at.current, r.text ?? '')
    setWords(put.words)
    requestAnimationFrame(() => {
      area.current?.focus()
      area.current?.setSelectionRange(put.caret, put.caret)
    })
  }
  if (state === 'idle')
    return (
      <IconButton label="Speak" className={cn('rounded-full', className)} onClick={press}>
        <Mic className="size-4" />
      </IconButton>
    )
  // listening, or turning what was heard into words: the same height as the box's buttons
  return (
    <button
      type="button"
      aria-label={state === 'reading' ? 'Making out your words' : 'Stop listening'}
      data-tip={state === 'reading' ? undefined : 'Stop listening (Esc drops it)'}
      disabled={state !== 'listening'}
      onClick={press}
      className={cn(
        'flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-bad-soft px-2.5 text-bad text-sm press',
        className,
      )}
    >
      {state === 'reading' ? (
        <Busy>Making out your words</Busy>
      ) : (
        <>
          <span className="size-2 animate-pulse rounded-full bg-bad" />
          {state === 'starting' ? 'Getting ready' : 'Listening'}
        </>
      )}
    </button>
  )
}
