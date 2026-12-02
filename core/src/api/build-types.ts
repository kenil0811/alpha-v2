// A build on New module as the window draws it (step 3b): a flow of four stages, one thing on the
// screen at a time, from the build's own cards and steps; the builder's prose is never part of it.
import type { CardView } from './card-types.ts'
import type { TaskLineView } from './types.ts'

export type BuildStage = 'understand' | 'brief' | 'build' | 'ready' | 'on'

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
    parts: { label: string; line: string; more: string[] }[] // only those it has something to say in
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
    turnOn: string // what Turn it on switches on, as code works it out
  } | null
  made: { id: string; name: string }[] // the modules this build made, for Delete
  firstRuns: { name: string; ok: boolean; words: string }[] // what ran when it was turned on
}
