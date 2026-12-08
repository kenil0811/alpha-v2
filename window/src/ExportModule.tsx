// Export module (the 8 Dec plan, step 1; fewer words on Kenil's look): a quiet button by Module
// details' title opens one pop-up: what the module is, in the words the file carries, and Include my
// setup, off until ticked, saying what of the person's goes with it. Export has the browser save
// each file (the Mac app puts it in Downloads), a module made here that this one reads first, as a
// file of its own; nothing is left on the server.
import type { ExportView, ModuleView } from '@alpha/core/api'
import { FileDown } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api, wordsOf } from './api.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Button } from './ui/button.tsx'
import { Dialog } from './ui/dialog.tsx'
import { notify } from './ui/notice.tsx'
import { TickBox } from './ui/tick-box.tsx'

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

// "Your 4 setup rows and 2 rules go in the file too", only what there is
function ticked(setup: ExportView['setup']): string {
  const what = [
    setup.rows && plural(setup.rows, 'setup row'),
    setup.lines && plural(setup.lines, 'rule'),
  ].filter(Boolean)
  const one = setup.rows + setup.lines === 1
  return `Your ${what.join(' and ')} ${one ? 'goes' : 'go'} in the file too.`
}

export function ExportModule({ m }: { m: ModuleView }) {
  const [open, setOpen] = useState(false)
  const [look, setLook] = useState<ExportView | null>(null)
  const [setup, setSetup] = useState(false)
  const { busy, problem, act } = useAct()
  useEffect(() => {
    if (!open) return
    setLook(null)
    setSetup(false)
    api.get<ExportView>(`/api/modules/${m.id}/export`).then(setLook, (err) =>
      setLook({
        module: m.name,
        about: null,
        files: [],
        setup: { rows: 0, lines: 0 },
        refused: wordsOf(err),
      }),
    )
  }, [open, m.id, m.name])
  const others = look?.files.slice(0, -1) ?? []
  const send = () =>
    act(async () => {
      for (const f of look?.files ?? [])
        await api.download(`/api/modules/${f.module}/export`, { setup }, f.file)
      notify({
        words: `Exported ${look?.files.map((f) => `${f.name} ${f.version}`).join(' and ')}`,
      })
      setOpen(false)
    })
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        <FileDown className="size-3.5" />
        Export module
      </Button>
      <Dialog
        open={open}
        title={`Export ${m.name}`}
        cross="Cancel"
        onClose={() => setOpen(false)}
        actions={
          look &&
          !look.refused && (
            <Button variant="primary" busy={busy} onClick={send}>
              <FileDown className="size-3.5" />
              Export
            </Button>
          )
        }
      >
        {!look ? (
          <p className="text-ink-3">Getting it ready</p>
        ) : look.refused ? (
          <Refusal words={look.refused} />
        ) : (
          <div className="flex flex-col gap-4">
            {look.about && <p className="text-ink-2">{look.about}</p>}
            {others.length > 0 && (
              <p className="text-ink-3">
                {others.map((o) => o.name).join(' and ')} {others.length === 1 ? 'goes' : 'go'} too,
                as {m.name} reads {others.length === 1 ? 'it' : 'them'}
              </p>
            )}
            {(look.setup.rows > 0 || look.setup.lines > 0) && (
              <TickBox
                checked={setup}
                onChange={setSetup}
                label="Include my setup"
                sub={ticked(look.setup)}
              />
            )}
            <Refusal words={problem} />
          </div>
        )}
      </Dialog>
    </>
  )
}
