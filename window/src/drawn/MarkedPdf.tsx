// A document's pages drawn one under another, with sentences marked on them: what moved or changed
// in it, at a glance. Where a sentence stands is the core's to find (routes/asks.ts); one it cannot
// find is not marked.
import type { FileView, FoundLines } from '@alpha/core/api'
import { useEffect, useState } from 'react'
import { api } from '../api.ts'
import { CoreImage } from '../ui/core-file.tsx'
import { useLoad } from '../ui/failed.tsx'

export function MarkedPdf({
  file,
  marks,
}: {
  file: { hash: string; name: string }
  marks: string[]
}) {
  const { data } = useLoad<FileView>(`/api/files/${file.hash}/view`)
  const [found, setFound] = useState<FoundLines[]>([])
  const wanted = JSON.stringify(marks)
  useEffect(() => {
    let live = true
    const words = JSON.parse(wanted) as string[]
    if (words.length)
      api.post<FoundLines[]>(`/api/files/${file.hash}/find`, { words }).then(
        (f) => live && setFound(f),
        () => undefined, // the page shows without its marks
      )
    return () => {
      live = false
    }
  }, [file.hash, wanted])
  const pages = Array.from({ length: Math.min(data?.pages ?? 1, 6) }, (_, i) => i + 1)
  return (
    <div className="flex flex-col gap-3">
      {pages.map((n) => (
        <Page key={n} file={file} n={n} found={found.filter((f) => f.page === n)} />
      ))}
      <a href={`#/file/${file.hash}`} className="truncate text-accent text-sm hover:underline">
        {file.name}
      </a>
    </div>
  )
}

function Page({
  file,
  n,
  found,
}: {
  file: { hash: string; name: string }
  n: number
  found: FoundLines[]
}) {
  // the page in points: drawn at twice them
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  return (
    <div className="relative border border-line bg-surface">
      <CoreImage
        path={`/api/files/${file.hash}/page/${n}`}
        alt={`Page ${n} of ${file.name}`}
        className="block w-full"
        onLoad={(e) =>
          setSize({
            w: e.currentTarget.naturalWidth / 2,
            h: e.currentTarget.naturalHeight / 2,
          })
        }
      />
      {size &&
        found.flatMap((f) =>
          f.boxes.map(([left, top, right, bottom]) => (
            <span
              key={`${f.words}:${top}:${left}`}
              className="pointer-events-none absolute rounded-xs bg-accent/15"
              style={{
                left: `${((left - 2) / size.w) * 100}%`,
                top: `${((size.h - top - 1) / size.h) * 100}%`,
                width: `${((right - left + 4) / size.w) * 100}%`,
                height: `${((top - bottom + 2) / size.h) * 100}%`,
              }}
            />
          )),
        )}
    </div>
  )
}
