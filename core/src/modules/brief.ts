// A build's brief (the Module builder redesign, step 3): what it holds, and its words on its card.
// The job in the person's words and how we'll know it works, always; the rest only where this
// module has something to say in it. Its steps are what will be built, each as the person will meet
// it, and become the build's steps on Build it; its workflows are what the module will do by itself,
// each drawn as its line of steps, so the person corrects the flow before anything exists (the
// workflows design, 6 Dec). Read at a glance (Kenil, 2 Dec: "can't expect the user to be bombarded
// with so much info"): each part is one short line, with a few short points more for whoever opens
// it; kept short by the builder's own words, never a count in code (Kenil, 2 Dec: "i dont want it
// hardcoded").
export interface BriefPart {
  line: string
  more?: string[] | undefined
}

// A workflow as the brief draws it: when it starts in the person's words, its steps in order, each
// with one sentence, and what it hands on.
export interface BriefFlow {
  name: string
  starts: string
  steps: { name: string; does: string }[]
  hands_on?: string | undefined
}

export interface Know {
  what: string
  answer: string
  from: 'you' | 'found' | 'assumed'
}

export interface Brief {
  name: string
  job: string
  checks: string[]
  steps: string[]
  keeps?: BriefPart | undefined
  does?: BriefPart | undefined // a brief of before 10 Dec said what it does by itself in a line
  workflows?: BriefFlow[] | undefined // none of them: nothing of it runs by itself
  see?: BriefPart | undefined
  needs?: BriefPart | undefined
  asks_first?: BriefPart | undefined
  found?: BriefPart | undefined
  chose?: BriefPart | undefined
  leaves_out?: BriefPart | undefined // of what they asked, or a file they gave says
  // what it knows before the brief (who uses it, how the work is done today, where the data is, how
  // often, what is decided from it, what working looks like), each with where it came from
  know?: Know[] | undefined
}

export const KNOW_FROM = { you: 'you said', found: 'found', assumed: 'assumed' } as const

// each part's label, short enough to sit beside its line
export const BRIEF_PARTS: [keyof Brief, string][] = [
  ['keeps', 'It keeps'],
  ['does', 'By itself'],
  ['workflows', 'By itself'],
  ['see', 'You’ll see'],
  ['needs', 'It needs'],
  ['asks_first', 'It asks first'],
  ['found', 'I found'],
  ['chose', 'I chose'],
  ['leaves_out', 'Left out'],
]

export const bullets = (lines: string[]) => lines.map((l) => `- ${l.trim()}`).join('\n')

// A part as it was kept: one line and its points (a brief of before 2 Dec was a paragraph).
export const partOf = (v: unknown): BriefPart | null =>
  typeof v === 'string'
    ? v.trim()
      ? { line: v.trim() }
      : null
    : v && typeof v === 'object' && typeof (v as BriefPart).line === 'string'
      ? (v as BriefPart)
      : null

// A workflow in words: its name and start, then its steps in order, each with its sentence, and
// what it hands on.
const flowWords = (f: BriefFlow): string =>
  [
    `- **${f.name.trim()}**, ${f.starts.trim()}`,
    ...f.steps.map((s, i) => `  ${i + 1}. ${s.name.trim()}: ${s.does.trim()}`),
    ...(f.hands_on?.trim() ? [`  - Then: ${f.hands_on.trim()}`] : []),
  ].join('\n')

// The brief as its card shows it: the job, then each part this module has something to say in,
// one line with its points, then how we'll know it works.
export function briefDetail(b: Brief): string {
  return [
    `**The job:** ${b.job.trim()}`,
    ...BRIEF_PARTS.flatMap(([k, label]) => {
      if (k === 'workflows')
        return b.workflows?.length ? [`**${label}**\n${b.workflows.map(flowWords).join('\n')}`] : []
      const p = partOf(b[k])
      return p ? [`**${label}:** ${p.line}${p.more?.length ? `\n${bullets(p.more)}` : ''}`] : []
    }),
    ...(b.know?.length
      ? [
          `**What I know**\n${bullets(b.know.map((k) => `${k.what}: ${k.answer} (${KNOW_FROM[k.from] ?? k.from})`))}`,
        ]
      : []),
    `**How we’ll know it works**\n${bullets(b.checks)}`,
  ].join('\n\n')
}

// The brief's parts the module has something to say in, as the window draws them: each its label
// and line, with its points; what it does by itself, its workflows.
export const briefParts = (
  b: Brief,
): { label: string; line: string; more: string[]; workflows?: BriefFlow[] }[] =>
  BRIEF_PARTS.flatMap(([k, label]) => {
    if (k === 'workflows')
      return b.workflows?.length ? [{ label, line: '', more: [], workflows: b.workflows }] : []
    const p = partOf(b[k])
    return p ? [{ label, line: p.line, more: p.more ?? [] }] : []
  })
