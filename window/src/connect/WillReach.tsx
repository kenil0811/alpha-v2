// What a person says yes to when they connect something, in its pop-up: what Alpha will be able to
// reach there, what it needs their yes to do, and what it never does.
import type { ReactNode } from 'react'

export function WillReach({
  can,
  asks = null,
  never = null,
  children,
}: {
  can: string[]
  asks?: string | null
  never?: string | null
  children?: ReactNode // anything to know first
}) {
  return (
    <>
      <p>Alpha will be able to reach:</p>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-ink">
        {can.map((w) => (
          <li key={w}>{w}</li>
        ))}
      </ul>
      {(asks || never || children) && (
        <p className="text-ink-3 text-sm">
          {[asks && `It needs your yes to ${asks}.`, never].filter(Boolean).join(' ')} {children}
        </p>
      )}
    </>
  )
}
