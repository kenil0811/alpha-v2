// A build's Ready (ui-rules M4): failing tests first, the checks of the brief with the result
// each test gave, what the builder assumed, what is in the module and what arrives with it, a
// picture of each page, what a change changes, the workflows Turn it on switches on, and the button.
import type { BuildView } from '@alpha/core/api'
import { Flows } from './BuildFlows.tsx'
import { Button } from './ui/button.tsx'
import { CorePicture } from './ui/core-file.tsx'
import { DoneTick } from './ui/done-tick.tsx'
import { Fold } from './ui/fold.tsx'
import { List, Row } from './ui/list.tsx'
import { Answer } from './ui/question.tsx'
import { Section } from './ui/section.tsx'

const MARK = { passed: '✓', failed: '✗', 'cannot prove': '–' } as const

// Ready: what was not done first, each check with its result, what it needs, and Turn it on.
export function Ready({
  b,
  busy,
  onAnswer,
}: {
  b: BuildView
  busy: boolean
  onAnswer: (words: string) => void
}) {
  const r = b.ready
  if (!r) return null
  // at a glance (Kenil, 2 Dec: "again, TMI"): how the checks came out in one line, opening to
  // each; what was not done and what it needs in a line each; Turn it on, with what it starts
  // Amber and red only mean something is wrong (Kenil, 2 Dec): what the real rows show once it is
  // on is no warning, said plainly; a check that failed reaches Ready only with why (rules D17)
  const passed = r.checks.filter((c) => c.result === 'passed').length
  const later = r.checks.filter((c) => c.result === 'cannot prove').length
  const failed = r.checks.length - passed - later
  // a failing test is said first, each with what its test saw; it does not block Turn it on
  const fails = [
    ...r.checks.filter((c) => c.result === 'failed').map((c) => ({ what: c.check, why: c.how })),
    ...r.failing.map((f) => ({ what: f.name.replaceAll('-', ' '), why: f.why })),
  ]
  return (
    <Section
      title="Ready"
      about={`Every check of the brief, and what Turn it on starts.${b.draft ? (r.changes.length ? ' The module is as it was until you press Turn it on.' : ' Nothing of it is in your Alpha until you press Turn it on.') : ''}`}
    >
      {fails.length > 0 && (
        <div className="flex flex-col gap-1 rounded-md bg-warn-soft px-3 py-2 text-md text-warn">
          <span className="font-medium">
            {fails.length} {fails.length === 1 ? 'test fails' : 'tests fail'}
          </span>
          {fails.map((f) => (
            <span key={f.what}>
              {f.what}: {f.why}
            </span>
          ))}
        </div>
      )}
      <Fold
        className="text-md"
        summary={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {passed > 0 && (
              <span className="flex items-center gap-1.5 text-good">
                <DoneTick done className="size-4" />
                {passed === r.checks.length
                  ? `All ${passed} checks pass`
                  : `${passed} ${passed === 1 ? 'check passes' : 'checks pass'}`}
              </span>
            )}
            {later > 0 && (
              <span className="text-ink-2">
                {later} {later === 1 ? 'shows' : 'show'} on your own rows once it’s on
              </span>
            )}
            {failed > 0 && (
              <span className="text-bad">
                {failed} {failed === 1 ? 'check' : 'checks'} failed
              </span>
            )}
          </span>
        }
      >
        <List className="mt-2">
          {r.checks.map((c) => (
            <Row
              key={c.check}
              wrap
              lead={
                <span
                  className={
                    c.result === 'passed'
                      ? 'text-good'
                      : c.result === 'failed'
                        ? 'text-bad'
                        : 'text-ink-3'
                  }
                >
                  {MARK[c.result]}
                </span>
              }
              title={<span className="font-normal">{c.check}</span>}
              sub={c.how}
            />
          ))}
        </List>
      </Fold>
      {r.notDone && (
        <p className="text-md text-warn">
          <span className="text-ink">Not done: </span>
          {r.notDone}
        </p>
      )}
      {r.assumed.length > 0 && (
        <p className="text-ink-2 text-md">
          <span className="text-ink">Assumed: </span>
          {r.assumed.join('. ')}
        </p>
      )}
      {r.holds.map((h) => (
        <p key={h.label} className="text-ink-2 text-md">
          <span className="text-ink">{h.label}: </span>
          {h.line}
        </p>
      ))}
      {r.pictures.map((p) => (
        <Fold
          key={p.page}
          className="text-md"
          summary={<span>How {p.title} looks, on made-up rows</span>}
        >
          <CorePicture
            path={`/api/pictures/${p.picture}`}
            alt={`${p.title}, drawn on made-up rows`}
            boxClassName="mt-2 block w-full"
            className="w-full rounded-md border border-line"
          />
        </Fold>
      ))}
      {r.needs && (
        <p className="text-ink-2 text-md">
          <span className="text-ink">It needs from you: </span>
          {r.needs}
        </p>
      )}
      {r.changes.length > 0 && (
        <div className="flex flex-col gap-2 text-md">
          <span className="text-ink-3 text-sm">What changes</span>
          <List>
            {r.changes.map((c) => (
              <Row key={c} wrap title={<span className="font-normal">{c}</span>} />
            ))}
          </List>
        </div>
      )}
      {r.kept.length > 0 && (
        <p className="text-ink-2 text-md">
          <span className="text-ink">Stays as it is: </span>
          {r.kept.join(', ')}
        </p>
      )}
      {r.workflows.length > 0 && (
        <div className="flex flex-col gap-2 text-md">
          <span className="text-ink-3 text-sm">By itself, once it is on</span>
          <Flows flows={r.workflows} />
        </div>
      )}
      {r.waiting && (
        <div className="flex flex-col gap-2 pt-1">
          <div className="flex items-center justify-end gap-3">
            {/* said only where the workflows above do not: nothing runs, or one waits untried;
                a draft says it is not in their Alpha yet */}
            {!r.workflows.length || r.workflows.some((w) => !w.tried) ? (
              <span className="min-w-0 text-ink-3 text-sm">{r.turnOn}</span>
            ) : (
              b.draft && (
                <span className="min-w-0 text-ink-3 text-sm">
                  {r.changes.length ? 'Brings the change in.' : 'Puts it in your Alpha.'}
                </span>
              )
            )}
            <Button
              variant="primary"
              busy={busy}
              disabled={busy}
              onClick={() => onAnswer('Turn it on')}
            >
              Turn it on
            </Button>
          </div>
          <Answer busy={busy} onAnswer={onAnswer} placeholder="Or say what to change" />
        </div>
      )}
    </Section>
  )
}
