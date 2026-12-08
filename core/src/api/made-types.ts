// A file made from a conversation (Export, files step 3), as its line under the agent's reply
// shows it to its person alone: while it is made, how far it got; then the file, its sheets and
// what could not be read, with Retry (calls 19 and 20).
export interface MadeView {
  id: string
  name: string
  state: 'making' | 'made' | 'failed'
  progress: { done: number; of: number; rows: number; now: string | null }
  file: { hash: string; name: string; size: number } | null // gone: deleted since
  sheets: { name: string; file: string; from: string; rows: number }[]
  missing: { name: string; why: string }[] // what could not be read, said first
  problem: string | null
  rows: number
  again: string | null // the making its Retry started, which the line follows
  at: string
}
