// What a message is about, when the person wrote it in a place that says so (an inline row on a
// Setup, a row's page, a card, a choice list): the person's words stay their message, as typed,
// and Alpha adds this behind them for the model alone (config/about.yaml). No words are ever put
// in the person's box for them (Kenil, 29 Nov). Part of the window's contract (types.ts). By kind:
// a new boundary on that place's list; a new automation of a module, from its Setup; one row, from
// its page or a card's row; a person or an organization, from their page; a card, in place of its
// choices; files dropped on a module's Setup; a new choice of a field.
export type SayAbout =
  | { kind: 'boundary'; module?: string | undefined; agent?: string | undefined }
  | { kind: 'automation'; module: string }
  | { kind: 'row'; row: string; card?: string | undefined }
  // a tab on a row, as the person sees it: its choice (a month) and the saved version shown, if one
  | {
      kind: 'tab'
      row: string
      tab: string
      choice?: Record<string, string> | undefined
      version?: string | undefined
    }
  | { kind: 'person'; person: string }
  | { kind: 'card'; card: string }
  | { kind: 'files'; module: string; files: string[] }
  | { kind: 'choice'; table: string; field: string }
