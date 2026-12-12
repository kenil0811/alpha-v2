// One thing connected (Settings › Connections): its picture, its name, whose it is and whether it
// works, the same line for every kind of app, with its ⋮ at the right. A click opens it beside the
// page (ConnectionBeside.tsx), as everything else in Alpha opens. One that needs the person says so
// with one button that puts it right.

import { Refusal } from '../ui/act.tsx'
import { cn } from '../ui/cn.ts'
import { cutTip } from '../ui/cut-tip.ts'
import { useArrived } from '../ui/list.tsx'
import { Pill } from '../ui/pill.tsx'
import { updatedWords } from '../ui/update-now.tsx'
import { AppLogo } from './AppLogo.tsx'
import { AppMenu, useFix } from './acts.tsx'
import { type Connected, connectionHref, type Views } from './apps.ts'
import type { Asked } from './ConnectApp.tsx'

export function ConnectedApp(p: {
  app: Connected
  opened: boolean // its panel is open beside the page
  views: Views
  onAsk: (asked: Asked) => void
  onChange: () => void
}) {
  const { app: a } = p
  const { button, problem } = useFix(p)
  return (
    <div
      className={cn(
        'group/row relative flex flex-col border-hair border-t first:border-t-0',
        p.opened ? 'bg-accent-soft' : 'hover:bg-canvas',
        useArrived() && 'rise-in',
      )}
    >
      <div className="flex items-center gap-3 px-4 py-3">
        <AppLogo app={a} />
        <span className="flex min-w-0 flex-1 flex-col">
          {/* the whole line opens it */}
          <a
            href={connectionHref(a)}
            className="truncate font-medium text-base text-ink after:absolute after:inset-0"
          >
            {a.name}
          </a>
          <span className="truncate text-ink-3 text-sm" {...cutTip(a.sub)}>
            {a.sub}
          </span>
        </span>
        <AppState app={a} />
        <span className="relative flex shrink-0 items-center gap-1.5 empty:hidden">
          {button}
          <AppMenu {...p} />
        </span>
      </div>
      {(a.needs || problem) && (
        <p className="pr-4 pb-3 pl-17 text-ink-2 text-sm">
          {problem ? <Refusal words={problem} /> : needsWords(a)}
        </p>
      )}
    </div>
  )
}

// What is wrong, and who alone can put it right when that is someone else.
export const needsWords = (a: Connected): string =>
  !a.needs
    ? ''
    : a.mine
      ? a.needs.words
      : `${a.needs.words} Only ${a.line?.by ?? a.connection?.owner} can put it right.`

// How it stands, in a word.
export function AppState({ app: a }: { app: Connected }) {
  if (a.state === 'connected') return <Pill tone="good">Connected</Pill>
  if (a.state === 'needs') return <Pill tone="warn">Needs you</Pill>
  return (
    <span
      className="relative shrink-0 text-ink-3 text-sm"
      data-tip="Alpha reaches it again as soon as it is on."
    >
      {a.computer?.lastSeenAt ? `Off since ${updatedWords(a.computer.lastSeenAt)}` : 'Off now'}
    </span>
  )
}
