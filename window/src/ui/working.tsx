// The window shows it is working whenever a change is on its way to the core and has not come back
// within a moment: a thin bar runs across its top until it has (Kenil, 28 Nov: anything that takes
// a moment shows a sign). Mounted once; the control pressed shows it too where it can (busy).
import { useEffect, useState, useSyncExternalStore } from 'react'
import { changesOnTheirWay, watchChanges } from '../api.ts'

const AFTER_MS = 250 // a change back sooner shows nothing, so a quick one does not flicker

export function Working() {
  const writing = useSyncExternalStore(watchChanges, changesOnTheirWay) > 0
  const [shown, setShown] = useState(false)
  useEffect(() => {
    if (!writing) {
      setShown(false)
      return
    }
    const t = setTimeout(() => setShown(true), AFTER_MS)
    return () => clearTimeout(t)
  }, [writing])
  if (!shown) return null
  return (
    <div
      role="progressbar"
      aria-label="Saving"
      className="working fixed inset-x-0 top-0 z-(--z-pop) h-0.5 overflow-hidden bg-accent-soft"
    />
  )
}
