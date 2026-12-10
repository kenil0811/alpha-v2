// A line of a row's discussion (A8), as the window draws it: who said it, when, and who changed it
// last.
export interface SayView {
  id: string
  by: { kind: 'person' | 'alpha' | 'automation'; id: string | null; name: string }
  words: string
  at: string
  changed: { at: string; by: string } | null
}
