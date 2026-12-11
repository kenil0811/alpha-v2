// A build on New module as the window draws it (step 3b): a flow of four stages, one thing on the
// screen at a time, from the build's own cards and steps; the builder's prose is never part of it.
import type { CardView } from './card-types.ts'
import type { TaskLineView } from './types.ts'

export type BuildStage = 'understand' | 'brief' | 'build' | 'ready' | 'on'

// A workflow as a build draws it: on the brief as the builder said it, each step with its
// sentence; on Ready as it was kept, ticked once tried from start to end.
export interface BuildFlowView {
  name: string
  starts: string // when it starts, in words
  steps: { name: string; does?: string }[]
  hands_on?: string | undefined // what it hands on, on the brief
  tried?: boolean
}

export interface BuildView {
  id: string
  name: string | null // the module as the brief names it, once there is one
  words: string // what the person asked, as they put it
  stage: BuildStage
  working: boolean // the builder is at it now
  doing: string | null // what it last said it was doing, in a short line of its own
  spent: number | null // what it has cost so far, in US dollars, as Claude Code prices it
  stuck: boolean // it stopped with nothing waiting for the person: Run again
  looked: string[] // what it looked at and looked up, a short line each
  asked: { question: string; answer: string }[] // questions answered, oldest first
  card: CardView | null // what waits for the person now, other than the brief and Ready
  brief: {
    card: string
    waiting: boolean
    job: string
    // only those it has something to say in; what it does by itself, its workflows drawn
    parts: { label: string; line: string; more: string[]; workflows?: BuildFlowView[] }[]
    know: { what: string; answer: string; from: 'you' | 'found' | 'assumed' }[]
    checks: string[]
  } | null
  steps: TaskLineView[]
  ready: {
    card: string
    waiting: boolean
    notDone: string | null
    built: string[]
    checks: { check: string; result: 'passed' | 'failed' | 'cannot prove'; how: string }[]
    needs: string | null
    workflows: BuildFlowView[] // what Turn it on switches on, each as its steps
    // a change to a module that is there: what Turn it on changes in it, as code worked it out,
    // and what stays as the module has it because it changed since the build began
    changes: string[]
    kept: string[]
    // a new module, read from its draft: what is in it, what arrives with it, what it reads
    holds: { label: string; line: string }[]
    assumed: string[] // what the builder assumed, where the person skipped its questions
    failing: { name: string; why: string }[] // tests that fail and prove no check of the brief
    // each page the builder looked at in the draft, as drawn on made-up rows: its picture's hash
    pictures: { page: string; title: string; picture: string }[]
    turnOn: string // and in words, as code works it out
  } | null
  made: { id: string; name: string }[] // the modules this build made, for Delete
  // built in a draft that is not in yet: nothing of it is in the person's Alpha until Turn it on
  draft: boolean
  // a fix once it is on, made on a copy of the module until their Turn it on: what was wrong
  mend: string | null
  firstRuns: { name: string; ok: boolean; words: string }[] // what ran when it was turned on
}
