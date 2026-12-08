// A file made from the conversation, its line under the agent's reply (Export): asked of the core
// again as the making moves, following a Retry to the making it started, so the one line shows the
// newest. Its name saves the file (the Mac app puts it in Downloads). Its person's alone: the line
// is in their conversation only, and the core says the making is not there to anyone else.
import type { MadeView } from '@alpha/core/api'
import { useEffect, useState } from 'react'
import { api, wordsOf } from './api.ts'
import { useMadeMoves } from './live.ts'
import { inMacApp } from './macApp.ts'
import { saveCoreFile } from './ui/core-file.tsx'
import { Failed } from './ui/failed.tsx'
import { FileLine } from './ui/file-line.tsx'
import { notify } from './ui/notice.tsx'

export function MadeLine({ id }: { id: string }) {
  const [at, setAt] = useState(id) // the newest making: a Retry's, once there is one
  const [view, setView] = useState<MadeView | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [failed, setFailed] = useState<string | null>(null) // a load that failed, kept what came before
  const [tries, setTries] = useState(0)
  const [retrying, setRetrying] = useState(false)
  const [saving, setSaving] = useState(false)
  const moves = useMadeMoves(at, !view || view.state === 'making')
  useEffect(() => {
    void moves
    void tries
    let live = true
    api.get<MadeView>(`/api/made/${at}`).then(
      (v) => {
        if (!live) return
        setFailed(null)
        if (v.again) setAt(v.again)
        else setView(v)
      },
      (e) => live && setFailed(wordsOf(e)),
    )
    return () => {
      live = false
    }
  }, [at, moves, tries])
  if (!view) return failed ? <Failed words={failed} onRetry={() => setTries((t) => t + 1)} /> : null
  const retry = async () => {
    setRetrying(true)
    setProblem(null)
    try {
      const again = await api.post<MadeView>(`/api/made/${view.id}/retry`)
      setAt(again.id)
      setView(again)
    } catch (e) {
      setProblem(wordsOf(e))
    } finally {
      setRetrying(false)
    }
  }
  const file = view.file
  const save = async () => {
    if (!file) return
    setSaving(true)
    setProblem(null)
    try {
      await saveCoreFile(`/api/files/${file.hash}`, file.name)
      if (inMacApp()) notify({ words: `${file.name} is in Downloads.` })
    } catch (e) {
      setProblem(wordsOf(e))
    } finally {
      setSaving(false)
    }
  }
  return (
    <div className="flex flex-col gap-1.5">
      <FileLine
        name={file?.name ?? view.name}
        state={view.state}
        now={view.progress.now}
        done={view.progress.done}
        of={view.progress.of}
        rows={view.state === 'making' ? view.progress.rows : view.rows}
        sheets={view.sheets.length}
        size={view.state === 'made' ? (file?.size ?? null) : undefined}
        onSave={file ? () => void save() : undefined}
        saving={saving}
        missing={view.missing}
        problem={view.problem}
        onRetry={() => void retry()}
        retrying={retrying}
      />
      {problem && <div className="text-bad text-sm">{problem}</div>}
    </div>
  )
}
