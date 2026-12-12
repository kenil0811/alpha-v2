// A boundary's Details (⋮ on its line; #/rule/<id>), beside the page or on its own: what it is about,
// under it what Alpha does, as its group is called, with its switch and ⋮; the person's own words
// that asked for it; then a line each for where it holds, who made it and when, and how often it was
// used (Kenil, 12 Dec: a big serif sentence over a box whose words ran off it looked bad). One
// Alpha noticed shows what it noticed it in, with the tick and the cross.
import type { RuleView } from '@alpha/core/api'
import type { ReactNode } from 'react'
import { BoundaryActs, Sentence } from './Boundaries.tsx'
import { dayWords } from './time.ts'
import { Pane, PaneSection } from './ui/part.tsx'
import { SIDE_SAYS } from './ui/sides.ts'

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function BoundaryPage({ rule: r }: { rule: RuleView }) {
  const noticed = r.kind === 'inferred'
  const { on } = r
  const holds = [on.agent, on.automation, on.module].filter(Boolean).join(' · ')
  const uses = r.uses === 1 ? 'Once' : `${r.uses} times`
  return (
    <div className="mx-auto h-full w-full max-w-3xl overflow-y-auto">
      <Pane>
        <PaneSection>
          <div className="flex items-start gap-3">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <h1 className="break-words text-ink text-lg">
                <Sentence parts={noticed ? r.parts : r.act} />
              </h1>
              <p className="text-ink-3 text-sm">
                {r.offAt
                  ? `${noticed ? 'Dismissed' : 'Switched off'} ${dayWords(r.offAt)}`
                  : noticed
                    ? 'Alpha noticed you keep to this'
                    : SIDE_SAYS[r.side]}
              </p>
            </div>
            <span className="flex shrink-0 items-center gap-2">
              <BoundaryActs r={r} />
            </span>
          </div>
        </PaneSection>
        {r.said && (
          <PaneSection title="What you said">
            <p className="break-words text-ink-2 text-md">“{r.said}”</p>
          </PaneSection>
        )}
        {r.noticedFrom.length > 0 && (
          <PaneSection title="What Alpha noticed it in">
            <ul className="flex flex-col">
              {r.noticedFrom.map((l) => (
                <Fact key={l.id} term={l.words}>
                  {cap(dayWords(l.at))}
                </Fact>
              ))}
            </ul>
          </PaneSection>
        )}
        <PaneSection title="Details">
          <ul className="flex flex-col">
            <Fact term="Where it holds">{holds || 'Everywhere in Alpha'}</Fact>
            {on.person && (
              <Fact term="Whose it is">{on.person === 'you' ? 'Yours' : on.person}</Fact>
            )}
            {on.onItsOwn && <Fact term="When">Only what Alpha does on its own</Fact>}
            <Fact
              term={
                noticed
                  ? 'Noticed'
                  : r.kit
                    ? 'Came with'
                    : r.always
                      ? 'You chose Always'
                      : 'Made by'
              }
            >
              {noticed || r.always
                ? cap(dayWords(r.madeAt))
                : `${r.kit ?? r.madeBy}, ${dayWords(r.madeAt)}`}
            </Fact>
            <Fact term="Used">
              {r.uses
                ? `${uses}${r.lastUsedAt ? `, last ${dayWords(r.lastUsedAt)}` : ''}`
                : 'Not yet'}
            </Fact>
          </ul>
        </PaneSection>
      </Pane>
    </div>
  )
}

// A fact in a line: what it is in light words, and what it says at the right, whole.
function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <li className="flex min-h-8 items-baseline justify-between gap-6 border-hair border-t py-1.5 text-md first:border-t-0">
      <span className="min-w-0 break-words text-ink-3">{term}</span>
      <span className="min-w-0 break-words text-right text-ink">{children}</span>
    </li>
  )
}
