// The people of a hosted Alpha, each with a space of their own (docs/rules.md, A9): an Alpha that is
// theirs alone, run by its own user of the machine on its own port, with its own world, files,
// secrets and programs. What is kept here is only where each is and whose: never a password, a session
// or a row. Written by the machine's own commands (release/server/spaces), read again when it changes.
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { z } from 'zod'
import { isSpaceName } from './names.ts'

const SpaceLine = z.object({
  name: z.string().refine(isSpaceName),
  person: z.string().min(1),
  email: z.string().min(3),
  port: z.number().int().positive(),
  key: z.string().min(32), // shared with that space alone: what the door says under it, it believes
  madeAt: z.string(),
  host: z.boolean().default(false), // whoever runs this Alpha: they add people, and see who there is
})
export type Space = z.infer<typeof SpaceLine>

export class Spaces {
  private file: string
  private at = -1
  private list: Space[] = []

  constructor(file: string) {
    this.file = file
  }

  all(): Space[] {
    if (!existsSync(this.file)) return []
    const at = statSync(this.file).mtimeMs
    if (at !== this.at) {
      this.list = z.array(SpaceLine).parse(JSON.parse(readFileSync(this.file, 'utf8')))
      this.at = at
    }
    return this.list
  }
  named(name: string | null | undefined): Space | null {
    return (name && this.all().find((s) => s.name === name)) || null
  }
  ofEmail(email: string): Space | null {
    const e = email.trim().toLowerCase()
    return this.all().find((s) => s.email.toLowerCase() === e) ?? null
  }
}

// When each person was last in, to the hour: all the door keeps of what they do.
export class Seen {
  private file: string
  private on: Record<string, string>

  constructor(file: string) {
    this.file = file
    this.on = existsSync(file)
      ? (JSON.parse(readFileSync(file, 'utf8')) as Record<string, string>)
      : {}
  }
  last(space: string): string | null {
    return this.on[space] ?? null
  }
  now(space: string): void {
    const was = Date.parse(this.on[space] ?? '')
    if (Date.now() - was < 3_600_000) return // told once an hour, not at every page
    this.on[space] = new Date().toISOString()
    keepFile(this.file, this.on)
  }
}

const keepFile = (file: string, what: unknown) => {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(`${file}.new`, JSON.stringify(what, null, 1), { mode: 0o600 })
  renameSync(`${file}.new`, file)
}

// Which space each paired computer belongs to, learned as it pairs, so its Bridge finds its way back
// with no address of its own.
export class Computers {
  private file: string
  private of: Record<string, string>

  constructor(file: string) {
    this.file = file
    this.of = existsSync(file)
      ? (JSON.parse(readFileSync(file, 'utf8')) as Record<string, string>)
      : {}
  }
  space(computer: string): string | null {
    return this.of[computer] ?? null
  }
  paired(computer: string, space: string): void {
    this.of[computer] = space
    keepFile(this.file, this.of)
  }
}
