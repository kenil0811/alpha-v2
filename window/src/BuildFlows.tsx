// What a module does by itself, as a build shows it (the workflows design, call 12): each workflow
// its name and start on one line and its steps under it as chips in order; on the brief, each
// step's sentence one click away and what the workflow hands on, so the person corrects the flow
// before anything exists; on Ready, its steps ticked once a try of it from start to end has passed.
import type { BuildFlowView } from '@alpha/core/api'
import { Fold } from './ui/fold.tsx'
import { StepChip, StepChips } from './ui/step-chips.tsx'

function Flow({ f }: { f: BuildFlowView }) {
  // a lone step bearing the workflow's own name says nothing more
  const lone = f.steps.length === 1 && f.steps[0]?.name.toLowerCase() === f.name.toLowerCase()
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        <span className="text-ink">{f.name}</span>
        <span className="text-ink-3 text-sm">{f.starts}</span>
      </div>
      {!lone && (
        <StepChips>
          {f.steps.map((s) => (
            <StepChip key={s.name} name={s.name} done={f.tried} />
          ))}
        </StepChips>
      )}
    </div>
  )
}

export function Flows({ flows }: { flows: BuildFlowView[] }) {
  return (
    <div className="flex min-w-0 flex-col gap-4 font-normal">
      {flows.map((f) => (
        <Flow key={f.name} f={f} />
      ))}
    </div>
  )
}

// The brief's: the same, opening to what each step does, a sentence each.
export function BriefFlows({ flows }: { flows: BuildFlowView[] }) {
  return (
    <div className="flex min-w-0 flex-col gap-3 font-normal">
      <Flows flows={flows} />
      <Fold className="text-sm" summary="What each step does">
        <div className="mt-2 flex flex-col gap-3 text-ink-2 text-md">
          {flows.map((f) => (
            <div key={f.name} className="flex flex-col gap-1">
              {flows.length > 1 && <span className="text-ink">{f.name}</span>}
              <ol className="flex list-decimal flex-col gap-1 pl-5">
                {f.steps.map((s) => (
                  <li key={s.name}>
                    {s.name}: {s.does}
                  </li>
                ))}
              </ol>
              {f.hands_on && <span>Then: {f.hands_on}</span>}
            </div>
          ))}
        </div>
      </Fold>
    </div>
  )
}
