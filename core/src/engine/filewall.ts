// The walls on the route's file tools: what a turn may read and write.
import { realpathSync } from 'node:fs'
import { resolve } from 'node:path'
import { draftsOf, MEND_WAY } from '../modules/builds.ts'
import type { World } from '../world/world.ts'
import type { Decision } from './provider.ts'

function inside(path: string, base: string, roots: string[]): boolean {
  let full = resolve(base, path)
  try {
    full = realpathSync(full)
  } catch {
    try {
      full = resolve(realpathSync(resolve(full, '..')), full.split('/').pop() as string)
    } catch {
      // a path whose folder is not there either: judged as written
    }
  }
  return roots.some((r) => full === r || full.startsWith(`${r}/`))
}

// The walls on the route's file tools: reads in the desk's folder, the modules, the drafts and the
// granted folders; writes in the first two only; and a module's module.yaml never by hand, since
// its sites and shape change through the shape tool and the person's cards. A build that works in
// a draft (modules/build-draft.ts) writes the whole module there, its module.yaml too, and nothing
// in the module folders until its Turn it on; no one else writes in a draft.
export function fileWall(
  tool: string,
  input: Record<string, unknown>,
  deskDir: string,
  modules: string,
  granted: string[],
  drafts?: { root: string; own: string | null; on?: boolean },
): Decision {
  const path = String(input.file_path ?? input.path ?? input.notebook_path ?? '')
  if (tool === 'Read') {
    if (inside(path, deskDir, [deskDir, modules, ...(drafts ? [drafts.root] : []), ...granted]))
      return { allow: true }
    return { allow: false, reason: `${path} is not in a folder the person granted.` }
  }
  if (tool === 'Write' || tool === 'Edit' || tool === 'NotebookEdit') {
    if (drafts && inside(path, deskDir, [drafts.root])) {
      if (drafts.own && inside(path, deskDir, [drafts.own])) return { allow: true }
      return { allow: false, reason: 'A draft is written only by its own build.' }
    }
    if (drafts?.own && inside(path, deskDir, [modules]))
      return {
        allow: false,
        reason: `This build writes its module in its draft, ${drafts.own}: nothing of it goes in the module folders before the person's Turn it on.`,
      }
    // a build that is on changes its module only on a copy (modules/build-mend.ts)
    if (drafts?.on && inside(path, deskDir, [modules]))
      return {
        allow: false,
        reason: `This build is on: its module changes only on a copy. ${MEND_WAY}.`,
      }
    if (/(^|\/)module\.yaml$/.test(path) && inside(path, deskDir, [modules]))
      return {
        allow: false,
        reason:
          'module.yaml is written by Alpha from the shape tool and the person’s cards, never by hand.',
      }
    if (inside(path, deskDir, [deskDir, modules])) return { allow: true }
    return {
      allow: false,
      reason: `Alpha writes files only in ${deskDir} and the module folders under ${modules}.`,
    }
  }
  return { allow: false, reason: `${tool} is not one of Alpha's tools.` }
}

// A desk's file wall: its own folder, the modules, the folders granted so far, and the drafts,
// of which its build's own is the one it writes (a task's thread that is a build in its draft).
export const deskFiles =
  (
    world: World,
    deskDir: string,
    modules: string,
    drafts: string,
    granted: () => string[],
    lane: string | null,
  ) =>
  (tool: string, input: Record<string, unknown>): Decision =>
    fileWall(tool, input, deskDir, modules, granted(), draftsOf(world, drafts, lane))
