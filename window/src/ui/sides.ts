import type { RuleView } from '@alpha/core/api'

// A boundary's side as the window says it, and the tone it is drawn in.
export const SIDE_WORDS: Record<RuleView['side'], string> = {
  never: 'Never',
  ask: 'Ask first',
  may: 'May',
}
export const SIDE_TONE: Record<RuleView['side'], string> = {
  never: 'text-bad',
  ask: 'text-warn',
  may: 'text-good',
}
