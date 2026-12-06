// When something starts on the clock: how often, and at what time where a time applies. An
// agent's routine is written with it, and a workflow's start changed where it shows (its head line).
import type { ReactNode } from 'react'
import { Field, Select } from './field.tsx'

export const EVERY: [string, string][] = [
  ['day', 'Every day'],
  ['weekday', 'Every weekday'],
  ['monday', 'Every Monday'],
  ['tuesday', 'Every Tuesday'],
  ['wednesday', 'Every Wednesday'],
  ['thursday', 'Every Thursday'],
  ['friday', 'Every Friday'],
  ['saturday', 'Every Saturday'],
  ['sunday', 'Every Sunday'],
  ['week', 'Every week'],
  ['month', 'Every month'],
  ['hour', 'Every hour'],
]

export interface Start {
  every: string
  at: string
}

// The start as the core takes it: every hour has no time.
export const startOf = (s: Start) => (s.every === 'hour' ? { every: s.every } : s)

export function StartField({
  value,
  onChange,
  after,
  autoFocus,
  onKeyDown,
}: {
  value: Start
  onChange: (s: Start) => void
  after?: ReactNode // what follows the time: its next run, a tick and a cross
  autoFocus?: boolean
  onKeyDown?: (e: React.KeyboardEvent) => void
}) {
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Enter and Escape for the fields inside
    <div className="flex flex-wrap items-center gap-2" onKeyDown={onKeyDown}>
      <Select
        value={value.every}
        aria-label="How often"
        autoFocus={autoFocus}
        onChange={(e) => onChange({ ...value, every: e.target.value })}
      >
        {EVERY.map(([v, label]) => (
          <option key={v} value={v}>
            {label}
          </option>
        ))}
      </Select>
      {value.every !== 'hour' && (
        <Field
          type="time"
          aria-label="At"
          value={value.at}
          onChange={(e) => onChange({ ...value, at: e.target.value })}
        />
      )}
      {after}
    </div>
  )
}
