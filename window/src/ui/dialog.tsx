// The one pop-up: the browser's own <dialog>, opened modal, so focus stays inside, Escape closes
// it and focus goes back where it was. It is the standard card lifted (ui/frame.tsx): a narrow
// box for a few words and their buttons, half the window wide for a form (wide), as tall as what
// it holds. Every pop-up in the window is a Dialog; one that asks before something that can't be
// undone is a Confirm, always narrow.
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Button } from './button.tsx'
import { cn } from './cn.ts'
import { FRAME } from './frame.tsx'
import { type Notice, notify } from './notice.tsx'
import { Cross } from './yes-no.tsx'

export function Dialog({
  open,
  title,
  lead,
  onClose,
  children,
  actions,
  wide = false,
  cross = actions ? 'Cancel' : 'Close',
}: {
  open: boolean
  title: string
  lead?: ReactNode // the picture of what it is about, before its title
  onClose: () => void
  children?: ReactNode
  actions?: ReactNode
  wide?: boolean // a form: half the window, a phone's width at the least
  cross?: 'Cancel' | 'Close' // the way out at its head: Cancel where it asks, Close where it shows
}) {
  const box = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = box.current
    if (!d) return
    if (open && !d.open) {
      d.showModal()
      // where it asks for something, the first thing to fill in has the focus, or the act it marks
      // as its own (data-first); else its cross does
      d.querySelector<HTMLElement>(
        'input:not([type=file], [disabled]), textarea, [data-first]:not([disabled])',
      )?.focus()
    }
    if (!open && d.open) d.close()
  }, [open])
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape, the keyboard's way out, is the dialog's own
    <dialog
      ref={box}
      // Escape closes it natively, and the screen hears it here
      onClose={onClose}
      // a click on the backdrop lands on the dialog itself
      onClick={(e) => e.target === box.current && onClose()}
      aria-label={title}
      className={cn(
        FRAME,
        'm-auto p-0 text-ink shadow-pop backdrop:bg-scrim',
        wide ? 'w-1/2 min-w-[min(28rem,calc(100vw-2rem))] max-w-none' : 'w-full max-w-md',
      )}
    >
      {open && (
        <div className="flex flex-col gap-3 p-4">
          <div className={cn('flex gap-3', lead ? 'items-center' : 'items-start')}>
            {lead}
            <h2 className="min-w-0 flex-1 font-medium text-ink text-lg">{title}</h2>
            <Cross label={cross} onClick={onClose} />
          </div>
          {children && <div className="text-ink-2 text-md">{children}</div>}
          {actions && <div className="flex justify-end gap-2 pt-1">{actions}</div>}
        </div>
      )}
    </dialog>
  )
}

// Asks before something that can't be undone: the button names what will happen, and the cross
// at its head (Cancel) holds the focus, so Return never deletes. Once the core said yes (onYes
// answered true), it closes and a notice says what happened in true words, and where to bring it
// back when there is a way; a refusal shows its own words where it was asked, and no notice.
export function Confirm({
  open,
  title,
  yes,
  onYes,
  done,
  onClose,
  busy = false,
  children,
}: {
  open: boolean
  title: string
  yes: string
  onYes: () => boolean | Promise<boolean> // true once the core did it
  done: Notice // what the notice says once it is done
  onClose: () => void
  busy?: boolean
  children?: ReactNode
}) {
  // its own press is one act: it turns while the core answers and can't be pressed twice (L43)
  const [going, setGoing] = useState(false)
  return (
    <Dialog
      open={open}
      title={title}
      onClose={onClose}
      actions={
        <Button
          variant="danger"
          busy={busy || going}
          disabled={busy || going}
          onClick={async () => {
            setGoing(true)
            try {
              if ((await onYes()) !== true) return
              notify(done)
              onClose()
            } finally {
              setGoing(false)
            }
          }}
        >
          {yes}
        </Button>
      }
    >
      {children}
    </Dialog>
  )
}
