// A module leaving as a file, and a file coming in as a module, as their pop-ups show them (the 8 Dec
// plan, step 1): what the module is, in the kit's description, and little else.

// What Export module would send: one file per module, the ones it reads first.
export interface ExportView {
  module: string
  about: string | null // what it is, as the file will say it
  files: { module: string; name: string; version: string; file: string }[]
  setup: { rows: number; lines: number } // what Include my setup adds, over every file
  refused: string | null // why it cannot leave
}

// What a pack is, before Import.
export interface PackLookView {
  name: string
  version: string
  about: string | null // what it is: its description
  signed: boolean
  there: string | null // the version here now, when this updates it
  same: boolean // that version is already here: Import changes nothing
  refused: string | null // what Import would say instead
  keeps: string[] // what it starts keeping of the connections it reads, each in words (rules D22)
}
