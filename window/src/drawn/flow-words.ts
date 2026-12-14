// What the flow says of a form's answers (Flow.tsx), apart from its drawing.
import type { DrawnAnswer } from '@alpha/core/api'

// It needs the person's answer: the form cannot go without one, and it is neither the row's own file nor
// the site's to fill in.
export const needs = (a: DrawnAnswer): boolean =>
  !a.words && a.needed && a.takes !== 'site' && !(a.takes === 'file' && a.file)

// "11 answers, 2 of them new for this one", or where they are all from.
export function toLookAtCount(answers: DrawnAnswer[], defaults: string): string {
  const n = answers.length
  const fresh = answers.filter((a) => a.from === 'new' || a.from === 'changed').length
  const all = `${n} answer${n === 1 ? '' : 's'}`
  return fresh ? `${all}, ${fresh} of them for this one alone` : `${all}, from ${defaults}`
}
