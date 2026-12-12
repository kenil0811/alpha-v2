// An app's tile: its first letter in its own colour, or a picture for what has no name of its own (a
// computer, a website, any mailbox); the same in every list (connect/apps.ts).
import { Globe, Laptop, Mail } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../ui/cn.ts'
import type { Picture } from './apps.ts'

const PICTURE: Record<Exclude<Picture, 'letter'>, ReactNode> = {
  mail: <Mail className="size-5" />,
  computer: <Laptop className="size-5" />,
  site: <Globe className="size-5" />,
}
// the eight colours a choice can have (app.css), so no app brings one of its own
const TONE = [
  'bg-opt-1-soft text-opt-1',
  'bg-opt-2-soft text-opt-2',
  'bg-opt-3-soft text-opt-3',
  'bg-opt-4-soft text-opt-4',
  'bg-opt-5-soft text-opt-5',
  'bg-opt-6-soft text-opt-6',
  'bg-opt-7-soft text-opt-7',
  'bg-opt-8-soft text-opt-8',
]

export function AppLogo({ app }: { app: { name: string; picture: Picture; tone: number } }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid size-10 shrink-0 place-items-center rounded-md font-semibold text-lg',
        TONE[app.tone - 1],
      )}
    >
      {app.picture === 'letter' ? app.name.charAt(0).toUpperCase() : PICTURE[app.picture]}
    </span>
  )
}
