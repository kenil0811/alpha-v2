// The buttons a table's automations put on each row (a row trigger, kit API 5): in the row's menu
// and on its panel, each running its automation on that row, whose run says how it went in Logs.
// And a source's switch, on a row of a table a workflow reads row by row (the workflows design,
// call 5): switched off, the workflow passes it by.
import { Play, ToggleLeft, ToggleRight } from 'lucide-react'
import { api } from '../api.ts'
import { Refusal, useAct } from '../ui/act.tsx'
import { Button } from '../ui/button.tsx'
import { notify } from '../ui/notice.tsx'
import { MenuItem, MenuLine } from '../ui/popover.tsx'
import { useRowButtons, useRowSwitches } from './context.ts'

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

// switched: it says so at the foot, with Undo
function useSwitch(row: string) {
  const { act } = useAct()
  const by = useRowSwitches()?.by ?? []
  const flip = (on: boolean, after?: () => void) =>
    void act(() => api.post(`/api/rows/${row}/switch`, { on })).then((ok) => {
      after?.()
      if (ok)
        notify({
          words: on
            ? `Switched on: ${by.join(' and ')} reads it again.`
            : `Switched off: ${by.join(' and ')} passes it by.`,
          undo: () => flip(!on),
        })
    })
  return flip
}

// in the row's menu, above its own lines
export function RowButtonItems({ row, onDone }: { row: string; onDone: () => void }) {
  const buttons = useRowButtons()
  const switches = useRowSwitches()
  const { press } = usePress(row)
  const flip = useSwitch(row)
  if (!buttons.length && !switches) return null
  const off = !!switches?.off.includes(row)
  return (
    <>
      {buttons.map((b) => (
        <MenuItem key={b.automation} onClick={() => press(b, onDone)}>
          <Play className="size-3.5 text-ink-3" />
          {b.label}
        </MenuItem>
      ))}
      {switches && (
        <MenuItem onClick={() => flip(off, onDone)}>
          {off ? (
            <ToggleLeft className="size-3.5 text-ink-3" />
          ) : (
            <ToggleRight className="size-3.5 text-ink-3" />
          )}
          {off ? 'Switch on' : 'Switch off'}
        </MenuItem>
      )}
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
