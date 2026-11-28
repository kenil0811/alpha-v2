// How to work's two files of before, one for each person and one for everyone, a line each
// ("- …"), some under a heading of their own ("## About you"): read into the firm's lines once
// (world/how.ts), and left as they were.
import { join } from 'node:path'
import type { WriteCtx } from './shape/index.ts'
import type { World } from './world.ts'

// Where they are kept: the person's, or everyone's.
export function instructionsFile(world: World, user: string | null): string {
  return join(world.paths.instructions, user ? `${user}.md` : 'everyone.md')
}

// One line kept, for a person or everyone, under its heading when it has one; a line kept already
// is not kept twice. It lives in the firm's lines now (world/how.ts); the files are read once.
export function keepLine(
  world: World,
  user: string | null,
  words: string,
  heading: string | undefined,
  ctx: WriteCtx,
  data: Record<string, unknown> = {},
): void {
  world.how.keep(words, { user }, ctx, heading ?? null, data)
}
