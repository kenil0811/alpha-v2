// What the front door asks of the machine: a person's space made, a new link for
// them, or a way into one for whoever runs this Alpha. Making a user of
// the machine is not the door's to do, so it leaves an ask in its folder, the machine's own program
// (release/server/spaces.mjs, run by systemd as one comes) checks it and does it, and the answer comes
// back beside. Nothing in an ask is ever run as words.
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'

export type Ask =
  | { do: 'add'; person: string; email: string }
  | { do: 'link'; name: string }
  // whoever runs this Alpha into someone's space (rules A10): the machine asks their own space whether
  // the session is theirs before it asks the other for a way in
  | { do: 'visit'; name: string; by: string; session: string }
const Done = z.object({
  name: z.string().optional(),
  link: z.string().optional(),
  code: z.string().optional(),
  problem: z.string().optional(),
})
export type Answered = z.infer<typeof Done>

const EVERY_MS = 400

export const asksIn =
  (dirs: { asks: string; done: string }, waitMs = 240_000) =>
  async (ask: Ask): Promise<Answered> => {
    const id = randomUUID()
    const file = join(dirs.asks, `${id}.json`)
    writeFileSync(`${file}.new`, JSON.stringify(ask), { mode: 0o600 })
    renameSync(`${file}.new`, file)
    const until = Date.now() + waitMs
    const back = join(dirs.done, `${id}.json`)
    while (Date.now() < until) {
      if (existsSync(back)) return Done.parse(JSON.parse(readFileSync(back, 'utf8')))
      await new Promise((r) => setTimeout(r, EVERY_MS))
    }
    return { problem: 'The machine did not answer in time. Look again in a minute.' }
  }
