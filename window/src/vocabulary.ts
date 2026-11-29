// The words a person reads in Alpha.
// The code keeps its own names (a kit, a company); the window never shows them. look.test.ts fails
// on any word on the left in what the window says.
export const NEVER_SAY: [RegExp, string][] = [
  [/\bkits?\b/i, 'module'],
  [/\bprojects?\b/i, 'module'],
  [/\bcompan(?:y|ies)\b/i, 'organization'],
  [/\bremember(?:ed|s)\b/i, 'How to work'],
  [/\bremov(?:e|es|ed|ing)\b/i, 'Delete'],
  [/\bnot now\b/i, 'Decline, or Cancel'],
  [/\bveto(?:es|ed)?\b/i, 'Decline'],
  [/\bcoming soon\b/i, 'the reason it can’t, on hover'],
  [/\bdid(?:n['’]t| not) finish\b/i, 'Failed, for a run'],
  // the UI review's step 1 (29 Nov): one word per act
  [/\bschedul(?:e|es|ed|ing)\b/i, 'Automation, Automations'],
  [/^\s*New\s*$/, 'Add'],
  [/\bNew (?:rule|row|task|boundary|line)\b/, 'Add'],
  [/\bAdd (?:schedule|a task|a way of working|a line)\b/i, 'Add'],
  [/^(?:send|delete|forget|keep|save) it\b/i, 'the verb alone (Send, Delete)'],
  [/\b(?:delete row|forget)\b/i, 'Delete'],
  [/\bgo back to this\b/i, 'Restore'],
  [/\borganis(?:e|ed|ation|ations)\b/i, 'organization (one spelling)'],
  [/\blog (?:out|in)\b/i, 'Sign out, Sign in'],
  [
    /\bnone yet\b|\bnothing has run yet\b|\bno \w+ added yet\b/i,
    'nothing: an empty place says nothing (T5)',
  ],
  [/[A-Za-z]'[A-Za-z]/, 'a curly apostrophe (’)'],
  [
    /^(?:To do|Doing|Working on it|Working|Waits for you|Waiting on you|Waiting its turn|Not started|Reported)$/,
    'In progress, Needs you, Waiting, Done or Failed',
  ],
]

// A card's plain answers, as the person reads them: a yes is Approve, a no is Decline.
export function answerWords(option: string): string {
  return option === 'Yes' ? 'Approve' : option === 'No' ? 'Decline' : option
}
