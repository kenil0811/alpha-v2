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
  [/\bAdd (?:automation|a task|a way of working|a line)\b/i, 'Add'],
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
  // step 2 (29 Nov): one word per act, held with its icon in acts.tsx
  [/\bRead now\b/, 'Sync'],
  [/^\s*Change something\s*$/, 'the chat icon beside the tick and the cross'],
  [
    /^(?:To do|Doing|Working on it|Working|Waits (?:for|on) you|Waiting on you|Waiting its turn|Not started|Reported)$/,
    'In progress, Needs you, Waiting, Done or Failed',
  ],
  // step 2b (29 Nov): a task inside a task is a step; Setup is only a tab (W8); a finished story (U4)
  [/\bsub-?tasks?\b|\bchecklists?\b/i, 'Step, Steps (W8)'],
  [/^\s*Part of\b/, 'Step of (W8)'],
  [/^\s*(?:Not )?set up\s*$/i, 'what the button does (Add), or Ready and Not ready (W8)'],
  [/^\s*Finished\.?\s*$/, 'Done (U4)'],
  [/^\s*Open it again\s*$/, 'Redo, or Carry on (U4)'],
]

// A card's plain answers, as the person reads them: a yes is Approve, a no is Decline.
export function answerWords(option: string): string {
  if (option === 'Yes') return 'Approve'
  // an answer Alpha wrote as "No" or "Not now" says Decline (W2); the answer sent is its own
  if (option === 'No' || /^not now$/i.test(option.trim())) return 'Decline'
  return option
}
