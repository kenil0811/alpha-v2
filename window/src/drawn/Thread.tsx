// What was written about a row, newest first: each message with who wrote it, when, what it means as
// its pill and what it says, all of it folded under; what was sent at the start of it all, in a line
// that opens the page as it was then. The notes people keep on the row sit beside it (its discussion, A8).
import type { DrawnThread } from '@alpha/core/api'
import { dateWords } from '../time.ts'
import { PictureLink } from '../ui/core-file.tsx'
import { Discussion } from '../ui/discussion.tsx'
import { Fold } from '../ui/fold.tsx'
import { Frame } from '../ui/frame.tsx'
import { Pill, type Tone } from '../ui/pill.tsx'
import { Empty } from '../ui/section.tsx'

export function Thread({ view, row }: { view: DrawnThread; row: string }) {
  const { messages, sent } = view
  return (
    <div className="grid items-start gap-4 @3xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex min-w-0 flex-col gap-3">
        {!messages.length && !sent.length && (
          <Empty>Once it is sent, what was sent and every reply show here.</Empty>
        )}
        {messages.length === 0 && sent.length > 0 && (
          <p className="text-ink-3 text-md">No reply yet.</p>
        )}
        {messages.map((m) => (
          <Frame key={m.row} className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="min-w-0 truncate font-medium text-base text-ink">
                {m.from || m.title}
              </span>
              {m.kind && <Pill tone={(m.tone ?? 'neutral') as Tone}>{m.kind}</Pill>}
              <span className="ml-auto text-ink-3 text-sm">
                {m.at ? dateWords(m.at, 'day') : ''}
              </span>
            </div>
            {m.from && <span className="text-ink-3 text-sm">{m.title}</span>}
            {m.words && <p className="text-ink text-md">{m.words}</p>}
            <div className="flex items-start gap-4 text-sm">
              {m.whole && (
                <Fold summary="The whole message" className="min-w-0 flex-1">
                  <p className="mt-2 whitespace-pre-wrap text-ink-2 text-md">{m.whole}</p>
                </Fold>
              )}
              {m.link && (
                <a
                  href={m.link}
                  target="_blank"
                  rel="noreferrer"
                  className="ml-auto shrink-0 text-accent hover:underline"
                >
                  Open the mail
                </a>
              )}
            </div>
          </Frame>
        ))}
        {sent.map((s) => (
          <p key={s.hash} className="flex flex-wrap items-center gap-x-2 text-ink-2 text-md">
            <span>
              Sent on {s.on.replace(/^www\./, '')}, {dateWords(s.at, 'day-clock')}
            </span>
            <PictureLink
              path={`/api/files/${s.hash}`}
              title={`The page on ${s.on} once it was sent`}
              words="See the page"
            />
          </p>
        ))}
      </div>
      <Frame className="flex min-w-0 flex-col gap-3">
        <h2 className="font-medium font-serif text-ink text-xl">Notes</h2>
        <Discussion row={row} />
      </Frame>
    </div>
  )
}
