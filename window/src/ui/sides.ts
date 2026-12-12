import type { RuleView } from '@alpha/core/api'

// What Alpha does under a boundary, in words: its group's heading wherever boundaries are listed,
// the line in its ⋮ that moves it there, and what its own page is called.
export const SIDE_SAYS: Record<RuleView['side'], string> = {
  never: 'Alpha never does this',
  ask: 'Alpha asks you first',
  may: 'Alpha does this without asking',
}
