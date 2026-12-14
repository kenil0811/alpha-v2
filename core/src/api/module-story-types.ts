// What happens in a module, step by step, as its Setup tells it first (ui-rules M11).
import type { TableRef } from './workflow-types.ts'

export interface ModuleStory {
  title: string
  steps: StoryStep[]
  told: boolean // its module tells it; else Alpha, from its workflows
  // what Run now starts: what sets it going, and what else the clock does; the rest goes on by itself
  starts: string[]
}

export interface StoryStep {
  name: string
  you: boolean // the person's own step
  when: string | null
  says: string | null
  does: string[] // the workflows that do it, by id: on or paused, when one last ran, what stopped
  change: TableRef[] // the tables they change it by
  now: { n: number; words: string; href: string | null } | null // the rows at it now
  work: StoryWork | null // at work on it now
}

// What a step is doing at this moment, as an agent's chat says it.
export interface StoryWork {
  rows: string[] // the rows it is on, by name
  done: { done: number; of: number } | null // of a list it works through
  next: number // the rows that wait their turn after these
  task: string | null // the agent's work on it, to watch
}
