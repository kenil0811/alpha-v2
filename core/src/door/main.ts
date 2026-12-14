// The front door of a hosted Alpha, as its own small program and its own user of the machine (door.ts;
// release/server/alpha-door.service). DOOR_HOME holds what the machine's own commands write for it
// (spaces.json, done/) and, under own/, the little it keeps itself.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { asksIn } from './asks.ts'
import { buildDoor } from './door.ts'
import { Computers, Seen, Spaces } from './spaces.ts'

const home = process.env.DOOR_HOME
const port = Number(process.env.DOOR_PORT ?? 4600)
if (!home) {
  console.error('DOOR_HOME is not set: say where the front door keeps what it knows.')
  process.exit(1)
}
const own = join(home, 'own')
mkdirSync(join(own, 'asks'), { recursive: true })
const root = join(import.meta.dirname, '..', '..', '..')
const windowDir = join(root, 'window', 'dist')
const index = join(windowDir, 'index.html')
const version = join(root, 'VERSION')
const door = buildDoor({
  spaces: new Spaces(join(home, 'spaces.json')),
  computers: new Computers(join(own, 'computers.json')),
  seen: new Seen(join(own, 'seen.json')),
  ask: asksIn({ asks: join(own, 'asks'), done: join(home, 'done') }),
  windowDir: existsSync(index) ? windowDir : null,
  build: existsSync(index)
    ? createHash('sha256').update(readFileSync(index)).digest('hex').slice(0, 12)
    : null,
  version: existsSync(version) ? readFileSync(version, 'utf8').trim() : 'from a repository',
  secure: true,
})
door.listen(port, '127.0.0.1', () => console.log(`The front door is open on 127.0.0.1:${port}.`))
const shut = () => {
  door.closeAllConnections()
  door.close(() => process.exit(0))
  setTimeout(() => process.exit(0), 3000).unref()
}
process.on('SIGINT', shut)
process.on('SIGTERM', shut)
