// The buttons a table's automations put on each row (a row trigger, kit API 5): in the row's menu
// and on its panel, each running its automation on that row, whose run says how it went in Logs.
// The moves its module gives a row (the kit format's A row's move): a change the person makes in one
// press, at once, said at the foot with Undo. And a source's switch, on a row of a table a workflow reads row by row (the workflows design,
// call 5): switched off, the workflow passes it by.
import type { MovedView, RowView } from '@alpha/core/api'
import { ArrowRightLeft, Play, ToggleLeft, ToggleRight } from 'lucide-react'
import { api } from '../api.ts'
import { askWhy } from '../fit/Why.tsx'
import { Refusal, useAct } from '../ui/act.tsx'
import { Button } from '../ui/button.tsx'
import { notify } from '../ui/notice.tsx'
import { MenuItem, MenuLine } from '../ui/popover.tsx'
import { useRowButtons, useRowMoves, useRowSwitches } from './context.ts'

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

// the moves this row is offered, and one pressed: theirs at once, with Undo
export function useMoves(row: RowView) {
  const { busy, problem, act } = useAct()
  const moves = useRowMoves().filter((m) =>
    Object.entries(m.when).every(([slug, any]) =>
      [row.values[slug] ?? ''].flat().some((v) => any.includes(String(v))),
    ),
  )
  const move = (name: string, after?: (ok: boolean) => void) => {
    let did: MovedView | null = null
    void act(async () => {
      did = await api.post<MovedView>(`/api/rows/${row.id}/move`, { name })
    }).then((ok) => {
      after?.(ok)
      if (!ok || !did) return
      notify({
        words: `${name}: done.`,
        undo: () => void api.post(`/api/rows/${row.id}/move/back`, did),
      })
      const why = moves.find((m) => m.name === name)?.why
      if (why) askWhy({ ...why, row: row.id })
    })
  }
  return { moves, busy, problem, move }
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
export function RowButtonItems({ row, onDone }: { row: RowView; onDone: () => void }) {
  const buttons = useRowButtons()
  const switches = useRowSwitches()
  const { press } = usePress(row.id)
  const { moves, move } = useMoves(row)
  const flip = useSwitch(row.id)
  if (!buttons.length && !switches && !moves.length) return null
  const off = !!switches?.off.includes(row.id)
  return (
    <>
      {moves.map((m) => (
        <MenuItem key={m.name} onClick={() => move(m.name, onDone)}>
          <ArrowRightLeft className="size-3.5 text-ink-3" />
          {m.name}
        </MenuItem>
      ))}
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
export function RowButtonBar({ row }: { row: RowView }) {
  const buttons = useRowButtons()
  const { busy, problem, press } = usePress(row.id)
  const { moves, busy: moving, problem: stayed, move } = useMoves(row)
  if (!buttons.length && !moves.length) return null
  return (
    <div className="flex flex-wrap items-center gap-2">
      {moves.map((m) => (
        <Button key={m.name} size="sm" disabled={moving} onClick={() => move(m.name)}>
          <ArrowRightLeft className="size-3.5" />
          {m.name}
        </Button>
      ))}
      {buttons.map((b) => (
        <Button key={b.automation} size="sm" busy={busy} disabled={busy} onClick={() => press(b)}>
          <Play className="size-3.5" />
          {b.label}
        </Button>
      ))}
      <Refusal words={problem ?? stayed} />
    </div>
  )
}
