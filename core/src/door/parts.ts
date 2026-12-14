// The big parts every space reads with (the PDFs' reader, its browser and its typesetter), made once on
// the machine into one folder, for every person's space to share (release/server/spaces.mjs): six
// gigabytes once, never once a person. Run as its own user, and handed to root after.
import { join } from 'node:path'
import { doclingEnv } from '@alpha/connector-files'
import { ensureBrowser } from '@alpha/connector-sdk'
import { pdfOfLatex } from '../files/latex.ts'

const at = process.argv[2]
if (!at) {
  console.error('Say where: node parts.ts <folder>.')
  process.exit(1)
}
await ensureBrowser(join(at, 'browsers'))
await doclingEnv(join(at, 'envs'))
// one page set, so what it is set with is there too
await pdfOfLatex('\\documentclass{article}\\begin{document}Alpha.\\end{document}', join(at, 'envs'))
console.log('The shared parts are ready.')
// the sandbox it was set in keeps a way out open, which would keep this up
process.exit(0)
