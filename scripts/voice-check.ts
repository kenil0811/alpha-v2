// Speaking to agents, checked on a Mac (the 8 Dec plan, step 2): the Mac speaks made-up sentences
// into files with `say`, and Alpha's listener (desktop/mac/listen.swift), built fresh, must give
// back their words. It needs a Mac and its speech model, so it is not in pnpm check; run it after a
// change to the listener. The microphone itself is the person's to try, in Alpha's Mac app.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const REPO = join(import.meta.dirname, '..')
const SAID = [
  'Add a task for Priya to call the bakery about the Friday order.',
  'Remind me on Monday to send the invoice to the landlord, and copy the accountant.',
]
// the words alone: case, punctuation and spacing are the recogniser's to choose
const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9' ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .join(' ')

if (process.platform !== 'darwin') {
  console.log('voice-check runs on a Mac: the listener is the Mac’s own.')
  process.exit(1)
}
const dir = mkdtempSync(join(tmpdir(), 'alpha-voice-'))
let failed = 0
try {
  const listener = join(dir, 'alpha-listen')
  execFileSync('xcrun', [
    'swiftc',
    '-O',
    '-target',
    `${process.arch === 'arm64' ? 'arm64' : 'x86_64'}-apple-macos14`,
    '-o',
    listener,
    join(REPO, 'desktop', 'mac', 'listen.swift'),
  ])
  for (const [i, sentence] of SAID.entries()) {
    const file = join(dir, `said-${i}.aiff`)
    execFileSync('say', ['-o', file, sentence])
    const lines = execFileSync(listener, ['file', file], { encoding: 'utf8' }).trim().split('\n')
    const heard = JSON.parse(lines.at(-1) ?? '{}') as {
      ok?: boolean
      text?: string
      problem?: string
    }
    const ok = heard.ok === true && words(heard.text ?? '') === words(sentence)
    if (!ok) failed++
    console.log(`${ok ? 'heard' : 'NOT heard'}: “${sentence}” → “${heard.text ?? heard.problem}”`)
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}
console.log(failed ? `voice-check: ${failed} of ${SAID.length} not heard` : 'voice-check: passed')
process.exit(failed ? 1 : 0)
