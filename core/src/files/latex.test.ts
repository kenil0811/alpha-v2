// A PDF made from LaTeX: what is said of a text with a fault, and, where the engine and its packages
// are here already (this Mac, after a journey), a PDF made in the sandbox that reads no file of the
// person's.
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { missingIn, pdfOfLatex, wrongWords } from './latex.ts'

const ENVS = join(import.meta.dirname, '..', '..', '..', '.data', 'envs')
const here = existsSync(join(ENVS, 'tectonic', 'cache', 'bundles'))
const doc = (body: string) =>
  `\\documentclass{article}\n\\begin{document}\n${body}\n\\end{document}\n`

describe('a PDF from LaTeX', () => {
  it('says a fault by its line, once, and that packages could not come as that', () => {
    expect(
      wrongWords(
        'error: main.tex:12: Undefined control sequence\nerror: something bad happened inside XeTeX; its output follows:\nerror: the XeTeX engine had an unrecoverable error\nerror: halted on potentially-recoverable error as specified',
        1,
      ),
    ).toBe('The LaTeX has a fault: line 12: Undefined control sequence.')
    expect(wrongWords('error: failed to fetch https://relay.fullyjustified.net/x', 1)).toMatch(
      /could not be fetched/,
    )
    expect(wrongWords('', null)).toMatch(/took too long/)
  })

  it('names each character its fonts do not have, once', () => {
    const said =
      'warning: could not represent character "‑" (0x2011) in font "ecrm1000"\nwarning: could not represent character "‑" (0x2011) in font "ecrm1000"'
    expect(missingIn(said)).toEqual(['‑'])
  })

  it('takes a whole document only', async () => {
    await expect(pdfOfLatex('\\section{Skills}', ENVS)).rejects.toThrow(/no \\documentclass/)
  })

  it.runIf(here)(
    'is made in the sandbox, and reads no file of the person’s',
    async () => {
      const made = await pdfOfLatex(doc('Hello'), ENVS)
      expect(made.bytes.subarray(0, 5).toString()).toBe('%PDF-')
      await expect(pdfOfLatex(doc('\\badcommand'), ENVS)).rejects.toThrow(/line 3: Undefined/)
      await expect(pdfOfLatex(doc(`\\input{${join(homedir(), '.zshrc')}}`), ENVS)).rejects.toThrow(
        /not found/,
      )
    },
    60_000,
  )
})
