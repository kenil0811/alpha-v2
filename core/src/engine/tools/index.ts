// The world tools, as entries of the tool registry: the Agent SDK serves them in process. Each
// declares its effect, which the gate adapter maps to the gates; each writes through the world,
// which journals and checks provenance. Grouped by what they touch, in the files here.
import type { ConnectorService } from '../../connectors/service.ts'
import type { World } from '../../world/world.ts'
import type { ToolEntry } from '../registry.ts'
import { agentTools } from './agents.ts'
import { automationTools } from './automation.ts'
import { browseTools } from './browse.ts'
import { buildTools } from './build.ts'
import { EFFECTS, type Hands, type Here, type Tooling } from './common.ts'
import { deskTools } from './desk.ts'
import { exportTools } from './export.ts'
import { moduleTools } from './module.ts'
import { rowTools } from './rows.ts'
import { runTools } from './run.ts'
import { shapeTools } from './shape.ts'
import { syncTools } from './sync.ts'
import { tabTools } from './tab.ts'
import { taskTools } from './task.ts'

export {
  EFFECTS,
  type Hands,
  type Here,
  instructionsFile,
  SERVER,
  type TurnContext,
} from './common.ts'
export { applyShape, describeShape, MAINTAINED_SHAPE, type ShapeAction } from './shape.ts'

export function worldTools(
  world: World,
  here: Here,
  hands?: Hands,
  connectors?: ConnectorService,
): ToolEntry[] {
  const t: Tooling = {
    world,
    here,
    hands,
    connectors,
    ctx: () => ({
      actor: here.current.agent
        ? { kind: 'alpha' as const, id: here.current.agent }
        : { kind: 'alpha' as const },
      user: here.current.user.id,
      turn: here.current.turn,
      said: here.fromSubagent ? null : here.current.said,
    }),
  }
  // in the order the model has always read them
  const [query, search, ...rows] = rowTools(t)
  const [ask, ...rest] = deskTools(t)
  return [
    query,
    search,
    ...shapeTools(t),
    ...rows,
    ask,
    ...agentTools(t),
    ...taskTools(t),
    ...tabTools(t),
    ...automationTools(t),
    ...rest,
    ...moduleTools(t),
    ...buildTools(t),
    ...runTools(t),
    ...browseTools(t),
    ...exportTools(t),
    ...syncTools(t),
    // a plugin's, for the agent this desk is
    ...(here.current.agent ? (hands?.plugins?.(here.current.agent, here) ?? []) : []),
  ].filter((x): x is ToolEntry => !!x)
}

export const TOOL_NAMES = Object.keys(EFFECTS).sort()
