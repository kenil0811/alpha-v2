// Times as a person says them: a clock time, "tomorrow at 07:00", "since you cleared it at 13:21".

// Every date and time the window shows, in one place and one way (the UI review, row 6): each form
// named for what it shows, in the person's own locale and zone. A date this year leaves its year
// out where the form says so.
export type DateForm =
  | 'clock' // 14:30
  | 'seconds' // 14:30:05
  | 'day' // 12 Nov, with its year when it is not this year
  | 'day-year' // 12 Nov 2026
  | 'day-clock' // 12 Nov, 14:30
  | 'weekday' // Mon 12 Nov
  | 'weekday-day' // Mon 12
  | 'long' // Monday 12 November
  | 'long-year' // Monday 12 November 2026
  | 'date-long' // 12 November 2026
  | 'month' // November 2026

const FORMS: Record<DateForm, Intl.DateTimeFormatOptions> = {
  clock: { hour: '2-digit', minute: '2-digit', hour12: false },
  seconds: { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false },
  day: { day: 'numeric', month: 'short' },
  'day-year': { day: 'numeric', month: 'short', year: 'numeric' },
  'day-clock': {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  },
  weekday: { weekday: 'short', day: 'numeric', month: 'short' },
  'weekday-day': { weekday: 'short', day: 'numeric' },
  long: { weekday: 'long', day: 'numeric', month: 'long' },
  'long-year': { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
  'date-long': { day: 'numeric', month: 'long', year: 'numeric' },
  month: { month: 'long', year: 'numeric' },
}

export function dateWords(at: string | number | Date, form: DateForm): string {
  const d = at instanceof Date ? at : new Date(at)
  const options =
    form === 'day' && d.getFullYear() !== new Date().getFullYear()
      ? { ...FORMS.day, year: 'numeric' as const }
      : FORMS[form]
  return form === 'clock' || form === 'seconds'
    ? d.toLocaleTimeString(undefined, options)
    : d.toLocaleString(undefined, options)
}

export const clock = (d: Date) => dateWords(d, 'clock')

// A time ahead or behind, as a person says it: "now", "today at 18:00", "tomorrow at 07:00".
export function dayWords(at: string): string {
  const d = new Date(at)
  const now = new Date()
  if (Math.abs(d.getTime() - now.getTime()) < 60_000) return 'now'
  const days = Math.round(
    (new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86_400_000,
  )
  if (days === 0) return `today at ${clock(d)}`
  if (days === 1) return `tomorrow at ${clock(d)}`
  if (days === -1) return `yesterday at ${clock(d)}`
  return `${dateWords(d, 'weekday')} at ${clock(d)}`
}

// How long something took: "under a second", "12 s", "4 min 3 s".
export function tookWords(ms: number | null): string {
  if (ms === null) return ''
  if (ms < 1000) return 'under a second'
  const s = Math.round(ms / 1000)
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`
}

// A due as a person says it: Today, Tomorrow, Fri 24 Oct, with its time when it has one.
export function dueWords(due: string): string {
  const d = new Date(due.includes('T') ? due : `${due}T12:00:00`)
  const days = Math.round(
    (new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86_400_000,
  )
  const day =
    days === 0
      ? 'Today'
      : days === 1
        ? 'Tomorrow'
        : days === -1
          ? 'Yesterday'
          : dateWords(d, 'weekday')
  return due.includes('T') ? `${day}, ${clock(d)}` : day
}

// The key a shortcut names: Command on a Mac, Control everywhere else.
export const MOD =
  typeof navigator !== 'undefined' && /Mac/.test(navigator.platform) ? '⌘' : 'Ctrl+'

// A moment as a datetime field shows it, in the person's own time.
export function toLocalInput(iso: string): string {
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}
