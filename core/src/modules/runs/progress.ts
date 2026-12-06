// How far a step that works a list has got while it runs (the workflows design, step 4): each row's
// answer counted as the script sends it, the window told at most once a second, so a tile can say
// "reading 3 of 6 sources". Held while the run runs, never kept.
const counts = new Map<string, { done: number; of: number }>()

function counting(run: string, of: number, notify: () => void): (done: number) => void {
  counts.set(run, { done: 0, of })
  let said = 0
  return (done) => {
    counts.set(run, { done, of })
    if (Date.now() - said < 1000 && done < of) return
    said = Date.now()
    notify()
  }
}

export const countOf = (run: string) => counts.get(run) ?? null
export const doneCounting = (run: string) => counts.delete(run)

// A script's list and its count, for the script's run; nothing when it works no list.
export const listed = (run: string, each: unknown[] | undefined, notify: () => void) =>
  each ? { each, onRow: counting(run, each.length, notify) } : {}
