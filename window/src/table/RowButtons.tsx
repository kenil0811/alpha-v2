// The buttons a table's automations put on each row (a row trigger, kit API 5): in the row's menu
// and on its panel, each running its automation on that row, whose run says how it went in Logs.
import { Play } from 'lucide-react'
import { api } from '../api.ts'
import { Refusal, useAct } from '../ui/act.tsx'
import { Button } from '../ui/button.tsx'
import { notify } from '../ui/notice.tsx'
import { MenuItem, MenuLine } from '../ui/popover.tsx'
import { useRowButtons } from './context.ts'

// pressed: the run starts; it says how it went in Logs
function usePress(row: string) {
  const { busy, problem, act } = useAct()
  const press = (b: { automation: string; label: string }, after?: () => void) =>
    void act(() => api.post(`/api/automations/${b.automation}/run`, { row })).then((ok) => {
      after?.()
      if (ok)
        notify({
          words: `${b.label}: started on this row.`,
          where: { label: 'Logs', href: '#/settings/logs' },
        })
    })
  return { busy, problem, press }
}

// in the row's menu, above its own lines
export function RowButtonItems({ row, onDone }: { row: string; onDone: () => void }) {
  const buttons = useRowButtons()
  const { press } = usePress(row)
  if (!buttons.length) return null
  return (
    <>
      {buttons.map((b) => (
        <MenuItem key={b.automation} onClick={() => press(b, onDone)}>
          <Play className="size-3.5 text-ink-3" />
          {b.label}
        </MenuItem>
      ))}
      <MenuLine />
    </>
  )
}

// on the row's panel, under its title
export function RowButtonBar({ row }: { row: string }) {
  const buttons = useRowButtons()
  const { busy, problem, press } = usePress(row)
  if (!buttons.length) return null
  return (
    <div className="flex flex-wrap items-center gap-2">
      {buttons.map((b) => (
        <Button key={b.automation} size="sm" busy={busy} disabled={busy} onClick={() => press(b)}>
          <Play className="size-3.5" />
          {b.label}
        </Button>
      ))}
      <Refusal words={problem} />
    </div>
  )
}
