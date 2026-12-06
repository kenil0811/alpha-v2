// "Showing n of m rows": said only when a page or a row sent the person to some of a table's
// rows, with Show all for the rest. A list's own filters and search are said by their chips and
// the count beside them, never by a line of their own.

// The line, or none. came: rows a page counted, the parts of the row the person came from, or
// what else sent them there, in its own words ("the ones this run added").
export type Came = 'page' | 'row' | { are: string } | null

export function showingWords(s: { shown: number; total: number; came: Came }): string | null {
  if (!s.came) return null
  const are =
    s.came === 'page'
      ? 'the ones a page counted'
      : s.came === 'row'
        ? 'the ones that belong to the row you came from'
        : s.came.are
  return `Showing ${s.shown} of ${s.total} rows, ${are}.`
}
