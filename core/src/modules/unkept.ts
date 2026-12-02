// A module's files are kept through keep, never left written in its folder (Kenil, 1 Dec: an agent
// wrote a page and a button's script with the shell and never kept them, so the button never
// existed; his yes to the wall, 2 Dec). The files a turn wrote in a module's places (its scripts,
// pages, automations, tests and the rest, and NOTES.md) that are not kept: the turn does not end
// while there are any.
import fs from 'node:fs'
import { join, relative } from 'node:path'
import git from 'isomorphic-git'
import { PLACES } from './keep.ts'

const keepable = (rel: string) =>
  rel === 'NOTES.md' || PLACES.some((p) => rel.startsWith(p) && rel.length > p.length)

const changedSince = (file: string, since: number) => {
  try {
    return fs.statSync(file).mtimeMs >= since
  } catch {
    return false
  }
}

// The NOTES.md the core writes as a new module's (its name as a heading, nothing more) is no
// agent's file to keep.
const coreStub = (dir: string, rel: string) => {
  if (rel !== 'NOTES.md') return false
  try {
    return /^# [^\n]*$/.test(fs.readFileSync(join(dir, rel), 'utf8').trim())
  } catch {
    return false
  }
}

// Every file under a folder, by its path inside it, but git's own.
function filesOf(dir: string, at = dir): string[] {
  return fs.readdirSync(at, { withFileTypes: true }).flatMap((e) => {
    if (e.name === '.git') return []
    const p = join(at, e.name)
    return e.isDirectory() ? filesOf(dir, p) : [relative(dir, p)]
  })
}

// The files written in a module's folder since a time and not kept, as <module folder>/<path>.
export async function unkeptSince(modulesDir: string, since: number): Promise<string[]> {
  if (!fs.existsSync(modulesDir)) return []
  const out: string[] = []
  for (const m of fs.readdirSync(modulesDir, { withFileTypes: true })) {
    if (!m.isDirectory()) continue
    const dir = join(modulesDir, m.name)
    const kept = fs.existsSync(join(dir, '.git'))
    const changed = kept
      ? (await git.statusMatrix({ fs, dir }))
          .filter(
            ([, head, workdir, stage]) => workdir !== 0 && (head !== workdir || workdir !== stage),
          )
          .map(([path]) => path)
      : filesOf(dir)
    for (const rel of changed)
      if (keepable(rel) && changedSince(join(dir, rel), since) && !coreStub(dir, rel))
        out.push(`${m.name}/${rel}`)
  }
  return out
}
