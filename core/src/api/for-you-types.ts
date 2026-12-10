// What reaches a member (A8): a line under For you on their Home, and what the @ list offers.
export interface ForYouLineView {
  id: string
  kind: 'tagged' | 'owner' | 'task'
  by: string // who did it, by name
  words: string // what was said, the field that names them, or the task's title
  at: string
  seen: boolean
  row: { id: string; name: string; table: string } | null // where it opens
  task: string | null
}
export interface ForYouView {
  waiting: number
  lines: ForYouLineView[]
}
// One offer of the @ list: a member, an agent, a row of any module, or a contact outside the firm.
export interface MentionView {
  label: string
  hint: string
  link: string // person:<id>, agent:<id> or row:<id>
  kind: 'member' | 'agent' | 'row' | 'contact'
}
