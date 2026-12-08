// What a journey says about a module that travels (the 8 Dec plan, step 1): its steps, done in
// travel-steps.ts, and its checks, judged there too.
import { z } from 'zod'

// One step: a module laid down as made here, from a folder in the repository; Export module pressed
// on its Module details; the file it saved brought in on a second, fresh Alpha through New module;
// a file of the module changed here; a row written there.
export const Travel = z.object({
  // the folder's tables, notes, workflows (paused), scripts, checks and files made as a conversation
  // makes them, its agents (agents/<key>/AGENT.md) made here and woken by its workflows, its setup
  // rows (setup.yaml) typed in and its How to work lines (rules.yaml) kept
  made: z.string().optional(),
  // Export module, Include my setup ticked or not: each file saved where the browser saves it
  export: z.object({ module: z.string(), setup: z.boolean().optional() }).optional(),
  // a file Export saved, brought in on the other Alpha's New module: its pop-up read, then Import
  import: z.string().optional(),
  // a file of a module here written anew, as a change from the Module builder leaves it
  change: z.object({ module: z.string(), file: z.string(), text: z.string() }).optional(),
  // a row typed into a table on the other Alpha, values by field name
  there_row: z.object({ table: z.string(), values: z.record(z.string(), z.unknown()) }).optional(),
})
export type Travel = z.infer<typeof Travel>

export const TravelChecks = [
  // a file Export saved: what its pop-up said, the files it holds, and those it must not
  z.object({
    exported: z.object({
      file: z.string(),
      shows: z.string().optional(),
      has: z.array(z.string()).optional(),
      not: z.array(z.string()).optional(),
    }),
  }),
  // whether the other Alpha's pop-up showed, its words, and what Import said there
  z.object({
    brought: z.object({
      pop_up: z.boolean().optional(),
      shows: z.string().optional(),
      said: z.string().optional(),
    }),
  }),
  // where a module says it came from on Module details: made here, or imported, signed or not
  z.object({
    module_from: z.object({
      module: z.string(),
      made_here: z.boolean().optional(),
      version: z.string().optional(),
      signed: z.boolean().nullable().optional(),
    }),
  }),
  // any other check, judged on the other Alpha
  z.object({ there: z.record(z.string(), z.unknown()) }),
] as const
