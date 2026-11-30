// A row's saved versions of tabs no longer there (tabs on every row, step 6, call 31): a kit's
// update dropped the tab, and what was saved of it stays with the row, read-only, until the row
// itself goes. Each opens on its values, as they were saved.
import type { Sourced } from '@alpha/core/api'
import { valueWords } from './TabValuePanel.tsx'
import { dateWords } from './time.ts'
import { useLoad } from './ui/failed.tsx'
import { Fold } from './ui/fold.tsx'

export interface KeptVersion {
  id: string
  name: string
  tab: string
  madeAt: string
  values: Record<string, Sourced>
}

const label = (key: string) => key.charAt(0).toUpperCase() + key.slice(1).replace(/[_-]/g, ' ')

export function useKeptVersions(row: string, version: number) {
  return useLoad<KeptVersion[]>(`/api/rows/${row}/kept-versions`, version).data ?? []
}

export function KeptVersions({ kept }: { kept: KeptVersion[] }) {
  return (
    <div className="flex flex-col gap-1 px-4 py-2">
      {kept.map((v) => (
        <Fold
          key={v.id}
          summary={
            <span>
              {v.name}{' '}
              <span className="text-ink-3">
                · {v.tab}, {dateWords(v.madeAt, 'day')}
              </span>
            </span>
          }
        >
          <dl className="flex flex-col gap-1.5 py-2 pl-5 text-md">
            {Object.entries(v.values).map(([k, x]) => (
              <div key={k} className="grid grid-cols-[140px_1fr] gap-3">
                <dt className="text-ink-3">{label(k)}</dt>
                <dd className="text-ink">{valueWords(x.value)}</dd>
              </div>
            ))}
          </dl>
        </Fold>
      ))}
    </div>
  )
}
