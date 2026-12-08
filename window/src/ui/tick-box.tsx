// A tick box for one choice a pop-up asks before it acts (Include my setup, Keep its agents): the
// box, its words in full, and in light words under them what ticking it does.
import type { ReactNode } from 'react'

export function TickBox({
  checked,
  onChange,
  label,
  sub,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: ReactNode
  sub?: ReactNode
}) {
  return (
    <label className="flex cursor-pointer gap-2.5 rounded-md border border-line p-3 hover:bg-hover">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 accent-(--accent)"
      />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="font-medium text-ink">{label}</span>
        {sub && <span className="text-ink-3 text-sm">{sub}</span>}
      </span>
    </label>
  )
}
