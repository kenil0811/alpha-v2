// A PDF made from LaTeX, by Tectonic (Kenil's job search, 13 Dec: a resume for each job, in the
// person's own LaTeX). The engine is the computer's own where it has one, else Alpha fetches its
// one pinned build, checked by its checksum, into its own folder (envs) the first time, as it does
// Docling's. It runs in the sandbox: it reads only the text it is given and its own packages, writes
// only beside them, reaches only the site its packages come from, and can start nothing.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { inflateSync } from 'node:zlib'
import { keepReadersIn } from '@alpha/connector-files'
import { SandboxManager } from '@anthropic-ai/sandbox-runtime'
import { latexBuild, mayCheckCertificates } from '../platform/latex.ts'
import { allow, forget, newId, sandbox } from '../sandbox.ts'
import { Refused } from '../world/kinds.ts'

const VERSION = '0.17.0'
const FROM = `https://github.com/tectonic-typesetting/tectonic/releases/download/tectonic%40${VERSION}/tectonic-${VERSION}-`
// the site its packages come from, whose relay sends on to wherever it keeps them now
const PACKAGES = ['relay.fullyjustified.net', '*.fullyjustified.net']
// the first document waits for its packages to come; after that one takes a second or two
const LONGEST_MS = 5 * 60_000

// Where the engine and its packages are kept: the running Alpha's own folder (envs), one for every
// world this process opens, so a try or a test, each in a world of its own, fetches nothing again.
let kept: string | null = null
export const keepEngineIn = (envs: string): void => {
  kept = envs
  keepReadersIn(envs)
}

// How many pages a PDF made here has, read from its own page tree (packed in its object streams), so
// saying it needs no reader.
export function pagesOf(pdf: Buffer): number | null {
  const counts: number[] = []
  const look = (s: string) => {
    for (const m of s.matchAll(
      /\/Type\s*\/Pages\b[^>]*?\/Count\s+(\d+)|\/Count\s+(\d+)[^>]*?\/Type\s*\/Pages\b/g,
    ))
      counts.push(Number(m[1] ?? m[2]))
  }
  look(pdf.toString('latin1'))
  for (let at = pdf.indexOf('stream'); at >= 0; at = pdf.indexOf('stream', at + 6)) {
    const from = at + 6 + (pdf[at + 6] === 13 ? 2 : 1)
    const to = pdf.indexOf('endstream', from)
    if (to < 0) break
    try {
      look(inflateSync(pdf.subarray(from, to)).toString('latin1'))
    } catch {
      // a font or a picture, not words
    }
    at = to + 3
  }
  return counts.length ? Math.max(...counts) : null
}

const quote = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`

let fetching: Promise<string> | null = null

// The engine: the computer's own, the one fetched before, or the pinned build fetched now.
async function engine(envs: string): Promise<string> {
  for (const p of [
    process.env.ALPHA_TECTONIC,
    '/opt/homebrew/bin/tectonic',
    '/usr/local/bin/tectonic',
    '/usr/bin/tectonic',
  ])
    if (p && existsSync(p)) return realpathSync(p)
  const at = join(envs, 'tectonic', VERSION, 'tectonic')
  if (existsSync(at)) return at
  fetching ??= fetchEngine(envs, at).finally(() => {
    fetching = null
  })
  return fetching
}

async function fetchEngine(envs: string, at: string): Promise<string> {
  const build = latexBuild()
  if (!build) throw new Refused('Making a PDF from LaTeX has no engine for this computer.')
  const res = await fetch(`${FROM}${build.name}`).catch(() => null)
  if (!res?.ok)
    throw new Refused(
      'The engine that makes a PDF from LaTeX could not be fetched just now. Try again in a while.',
    )
  const bytes = Buffer.from(await res.arrayBuffer())
  if (createHash('sha256').update(bytes).digest('hex') !== build.sha256)
    throw new Refused(
      'The engine that makes a PDF from LaTeX came with the wrong checksum, so it was not used.',
    )
  mkdirSync(join(envs, 'tectonic', VERSION), { recursive: true })
  const into = mkdtempSync(join(envs, 'tectonic', 'new-'))
  try {
    writeFileSync(join(into, 'a.tar.gz'), bytes)
    await ran('tar', ['-xzf', join(into, 'a.tar.gz'), '-C', into])
    chmodSync(join(into, 'tectonic'), 0o755)
    renameSync(join(into, 'tectonic'), at)
  } finally {
    rmSync(into, { recursive: true, force: true })
  }
  return at
}

const ran = (cmd: string, args: string[]) =>
  new Promise<void>((ok, fail) => {
    const p = spawn(cmd, args, { stdio: 'ignore' })
    p.on('error', fail)
    p.on('close', (code) => (code === 0 ? ok() : fail(new Error(`${cmd} ended with ${code}`))))
  })

export interface MadePdf {
  bytes: Buffer
  missing: string[] // characters its fonts do not have, left out of the PDF: each as it is
}

// The PDF of one LaTeX text, whole. What is wrong in the text is said as the engine says it, with
// its line.
export async function pdfOfLatex(latex: string, own: string): Promise<MadePdf> {
  const envs = kept ?? own
  if (!/\\documentclass/.test(latex))
    throw new Refused(
      'That is not a whole LaTeX document: it has no \\documentclass. Give the whole text, from \\documentclass to \\end{document}.',
    )
  const bin = await engine(envs)
  await sandbox()
  const cache = join(envs, 'tectonic', 'cache')
  mkdirSync(cache, { recursive: true })
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'alpha-latex-')))
  const id = newId()
  allow(id, PACKAGES)
  try {
    writeFileSync(join(dir, 'main.tex'), latex)
    const command = `TECTONIC_CACHE_DIR=${quote(realpathSync(cache))} ${[bin, '--untrusted', '--outdir', dir, join(dir, 'main.tex')].map(quote).join(' ')}`
    const wrapped = await SandboxManager.wrapWithSandbox(
      command,
      undefined,
      {
        filesystem: {
          denyRead: [homedir()],
          allowRead: [bin, dir, realpathSync(cache)],
          allowWrite: [dir, realpathSync(cache)],
          denyWrite: [],
        },
      },
      undefined,
      { commandId: id },
    )
    const { said, code } = await heard(mayCheckCertificates(wrapped), dir)
    const pdf = join(dir, 'main.pdf')
    if (code !== 0 || !existsSync(pdf)) throw new Refused(wrongWords(said, code))
    return { bytes: readFileSync(pdf), missing: missingIn(said) }
  } finally {
    forget(id)
    rmSync(dir, { recursive: true, force: true })
  }
}

function heard(command: string, cwd: string): Promise<{ said: string; code: number | null }> {
  return new Promise((ok) => {
    const p = spawn(command, { shell: true, cwd, stdio: ['ignore', 'pipe', 'pipe'] })
    let said = ''
    const add = (d: Buffer) => {
      said = (said + d.toString('utf8')).slice(-200_000)
    }
    p.stdout.on('data', add)
    p.stderr.on('data', add)
    const timer = setTimeout(() => p.kill('SIGTERM'), LONGEST_MS)
    p.on('close', (code) => {
      clearTimeout(timer)
      ok({ said, code })
    })
  })
}

// What was wrong, from what the engine said: its own errors with their lines, the first few.
export function wrongWords(said: string, code: number | null): string {
  const errors = [
    ...new Set(
      said
        .split('\n')
        .filter((l) => /^error:/i.test(l))
        .map((l) =>
          l
            .replace(/^error:\s*/i, '')
            .replace(/^\S*main\.tex:/, 'line ')
            .trim(),
        ),
    ),
  ].filter((l) => l && !/^halted on|^something bad happened|unrecoverable error/i.test(l))
  if (errors.some((e) => /fullyjustified|network|connect|dns/i.test(e)))
    return 'The packages this LaTeX uses could not be fetched just now. Try again in a while.'
  if (errors.length) return `The LaTeX has a fault: ${errors.slice(0, 3).join('; ')}.`
  return code === null
    ? 'Making the PDF took too long, so it was stopped.'
    : 'The LaTeX made no PDF, and its engine did not say why.'
}

export const missingIn = (said: string): string[] => [
  ...new Set(
    [...said.matchAll(/could not represent character "(.+?)"/gu)].map((m) => m[1] as string),
  ),
]
