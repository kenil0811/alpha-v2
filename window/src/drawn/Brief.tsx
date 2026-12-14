// What a row is about, read before anything is done on it (Kenil, 14 Dec): a few short parts, each under
// its name, with what fits ticked and what to mind marked, then the whole of it, folded.
import type { DrawnBrief } from '@alpha/core/api'
import { Check, CircleAlert } from 'lucide-react'
import { Fold } from '../ui/fold.tsx'
import { Frame } from '../ui/frame.tsx'
import { Empty } from '../ui/section.tsx'

export function Brief({ view }: { view: DrawnBrief }) {
  const { parts, whole } = view
  if (!parts.length && !whole)
    return <Empty>What it is about shows here once Alpha has read it.</Empty>
  return (
    <div className="flex flex-col gap-4">
      {parts.map((p) => (
        <Frame key={p.name} className="flex flex-col gap-2">
          <h2 className="font-medium font-serif text-ink text-xl">{p.name}</h2>
          <div className="flex flex-col gap-1.5">
            {lines(p.words).map((l) => (
              <p key={l.words} className="flex items-start gap-2 text-base text-ink">
                {l.is === 'fits' && (
                  <Check aria-label="Fits" className="mt-1 size-4 shrink-0 text-good" />
                )}
                {l.is === 'mind' && (
                  <CircleAlert aria-label="Mind" className="mt-1 size-4 shrink-0 text-warn" />
                )}
                <span className="min-w-0">{l.words}</span>
              </p>
            ))}
          </div>
        </Frame>
      ))}
      {whole && (
        <Frame>
          <Fold
            startOpen={!parts.length}
            summary={<span className="font-medium text-ink">{whole.name}</span>}
          >
            <p className="mt-3 whitespace-pre-wrap text-base text-ink-2">{whole.words}</p>
          </Fold>
        </Frame>
      )}
    </div>
  )
}

// A part's lines: ✓ before what fits, ! before what to mind.
export const lines = (words: string): { is: 'fits' | 'mind' | null; words: string }[] =>
  words
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) =>
      /^[✓✔]/.test(l)
        ? { is: 'fits', words: l.replace(/^[✓✔]\s*/, '') }
        : /^!/.test(l)
          ? { is: 'mind', words: l.replace(/^!\s*/, '') }
          : { is: null, words: l.replace(/^[-•]\s*/, '') },
    )
