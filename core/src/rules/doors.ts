// Every way in that can change a row or a module (docs/rules.md, R3). A rule's test tries the rule
// through each door that can do what the rule is about (`can`, each with its driver in
// drive.ts), and R3 fails on a route, a tool or a plugin call that writes and is named neither
// here nor in NOT_DOORS. A route is its method and path as the core registers it, `*` standing for
// a part worked out in code; a tool is `tool <name>`; a plugin's call is `plugin <call>`.

// What a door can do that a rule is about.
export type Act =
  | 'set' // change a value on a row
  | 'clear' // empty a value on a row
  | 'add' // add a row
  | 'remove' // remove a row
  | 'reset' // put a machine's value back over the person's
  | 'land' // meet an item again by its own key, as a reader or a connection does
  | 'revert' // undo what a run wrote
  | 'addField' // a new field on a table
  | 'renameTable'
  | 'renameField'
  | 'describe' // a table's sentence on what its rows are
  | 'keep' // a file in a module: an automation, a skill, a page, NOTES.md

export interface Door {
  name: string
  by: 'person' | 'alpha' | 'automation' | 'connector' | 'plugin' | 'kit'
  changes: 'rows' | 'module'
  where: string[]
  can: Act[]
}

export const DOORS: Door[] = [
  // rows and their values
  {
    name: 'window: set a value',
    by: 'person',
    changes: 'rows',
    where: ['POST /api/tables/:id/rows/:row'],
    can: ['set', 'clear'],
  },
  {
    name: 'window: add a row',
    by: 'person',
    changes: 'rows',
    where: ['POST /api/tables/:id/rows'],
    can: ['add'],
  },
  {
    name: 'window: paste',
    by: 'person',
    changes: 'rows',
    where: ['POST /api/tables/:id/rows/many'],
    can: ['set', 'add'],
  },
  {
    // a sheet's rows, the world's one import: tried wherever a row is added
    name: 'window: import',
    by: 'person',
    changes: 'rows',
    where: ['POST /api/tables/:id/import'],
    can: ['add'],
  },
  {
    name: 'window: remove',
    by: 'person',
    changes: 'rows',
    where: ['POST /api/tables/:id/rows/remove'],
    can: ['remove'],
  },
  {
    name: 'window: Reset',
    by: 'person',
    changes: 'rows',
    where: ['POST /api/tables/:id/rows/:row/reset'],
    can: ['reset'],
  },
  {
    name: 'window: files on a row',
    by: 'person',
    changes: 'rows',
    where: [
      'POST /api/files',
      'POST /api/tables/:id/rows/:row/files',
      'POST /api/tables/:id/rows/:row/files/:hash',
    ],
    can: [],
  },
  {
    name: 'window: a kept list (people, tasks)',
    by: 'person',
    changes: 'rows',
    where: [
      'POST /api/kept/*/rows/:id',
      'POST /api/kept/tasks/rows/:id',
      'POST /api/tasks',
      'POST /api/tasks/:id',
      'POST /api/tasks/:id/state',
      'DELETE /api/tasks/:id',
    ],
    can: [],
  },
  {
    name: 'window: a person’s own value per table',
    by: 'person',
    changes: 'rows',
    where: ['POST /api/people/:id/per/:table'],
    can: [],
  },
  {
    name: 'window: a card’s answer',
    by: 'person',
    changes: 'rows',
    where: [
      'POST /api/cards/:id',
      'POST /api/cards/:id/rows',
      'POST /api/cards/:id/tasks',
      'POST /api/cards/:id/send',
      'POST /api/cards/:id/hold',
      'POST /api/cards/:id/file',
      'POST /api/cards/:id/decline',
      'POST /api/cards/:id/merge-same',
      'POST /api/cards/:id/sign-in',
    ],
    can: [],
  },
  {
    name: 'window: Revert, Bring back',
    by: 'person',
    changes: 'rows',
    where: ['POST /api/undo'],
    can: ['revert'],
  },
  {
    name: 'window: Sync',
    by: 'person',
    changes: 'rows',
    // what it brings in comes through the connector's landing, tried there
    where: ['POST /api/connections/:id/sync', 'POST /api/tables/:id/read'],
    can: [],
  },
  { name: 'alpha: write', by: 'alpha', changes: 'rows', where: ['tool write'], can: ['add'] },
  {
    name: 'alpha: change',
    by: 'alpha',
    changes: 'rows',
    where: ['tool change'],
    can: ['set', 'clear', 'remove'],
  },
  // a file's import adds rows through the world's one import, as the window's does
  { name: 'alpha: file', by: 'alpha', changes: 'rows', where: ['tool file'], can: ['add'] },
  { name: 'alpha: task', by: 'alpha', changes: 'rows', where: ['tool task'], can: [] },
  // a row's tab made again, or saved as a version with edits, as the person's window does (step 6)
  { name: 'alpha: tab', by: 'alpha', changes: 'module', where: ['tool tab'], can: [] },
  {
    name: 'automation: a script',
    by: 'automation',
    changes: 'rows',
    where: ['the scripts’ API (modules/runs/api.ts)'],
    can: ['set', 'add', 'land'],
  },
  {
    name: 'connector: landing',
    by: 'connector',
    changes: 'rows',
    where: ['the connector service’s land (connectors/service.ts)'],
    can: ['set', 'add', 'land'],
  },
  {
    name: 'plugin: own rows',
    by: 'plugin',
    changes: 'rows',
    where: ['plugin own.add', 'plugin own.set', 'plugin own.change'],
    can: ['add'],
  },
  {
    name: 'people: merge and unmerge',
    by: 'person',
    changes: 'rows',
    where: [
      'POST /api/people/:id/name',
      'POST /api/people/:id/unmerge',
      'POST /api/people/:id/not',
      'POST /api/people/:id/you',
      'POST /api/people/pairs/:id',
    ],
    can: [],
  },

  // a module's shape and its files
  {
    name: 'alpha: shape',
    by: 'alpha',
    changes: 'module',
    where: ['tool shape'],
    can: ['addField', 'renameTable', 'renameField', 'describe'],
  },
  { name: 'alpha: keep', by: 'alpha', changes: 'module', where: ['tool keep'], can: ['keep'] },
  // a part of module.yaml (tabs, uses, text, documents): refused in a managed module and asked first
  // in a maintained one by setPart itself, held by modules/parts.test.ts
  { name: 'alpha: module', by: 'alpha', changes: 'module', where: ['tool module'], can: [] },
  {
    name: 'window: a table’s about, name, fields, tab',
    by: 'person',
    changes: 'module',
    where: [
      'POST /api/tables/:id/about',
      'POST /api/tables/:id/name',
      'POST /api/tables/:id/fields',
      'POST /api/tables/:id/fields/:field/delete', // a column deleted, its values kept for Bring back
      'POST /api/kept/*/fields', // a property on People or Organizations, in its one-row-per-person or per-organization table
      'POST /api/tables/:id/tab',
      'POST /api/tables/:id/sidebar',
      'POST /api/tables/sidebar', // every connection table in or out of the sidebar, at once
      'POST /api/tables/:id/default', // a choice's ★: the default a new row takes
    ],
    // a field is renamed by asking Alpha; the window renames the table only
    can: ['addField', 'renameTable', 'describe'],
  },
  {
    name: 'window: a module’s name, business case, place, and deleting it',
    by: 'person',
    changes: 'module',
    where: [
      'POST /api/modules/:id/name',
      'POST /api/modules/:id/case',
      'POST /api/modules/:id/place',
      'POST /api/modules/:id/delete',
      'POST /api/builds/:id/delete', // a build deleted midway, what it made with it on their word
    ],
    can: [],
  },
  {
    name: 'window: a kit’s fields and version',
    by: 'person',
    changes: 'module',
    where: [
      'POST /api/kits/:module/update',
      'POST /api/kits/:module/yours/back',
      'POST /api/kits/:module/fields/remove',
    ],
    can: [],
  },
  {
    // a tab on a row made again: its maker runs as a try does, writing only through its own doors
    name: 'window: make a tab',
    by: 'person',
    changes: 'module',
    where: ['POST /api/rows/:row/tabs/:tab/make'],
    can: [],
  },
  {
    // what a row's tab shows kept for good under a name, its words as the person edited them; a
    // figure is never changed in it (call 39)
    name: 'window: save a tab version',
    by: 'person',
    changes: 'module',
    where: ['POST /api/rows/:row/tabs/:tab/versions'],
    can: [],
  },
  {
    // a saved version deleted for good, on the person's word, said in the journal
    name: 'window: delete a tab version',
    by: 'person',
    changes: 'module',
    where: ['POST /api/rows/:row/tabs/:tab/versions/:id/delete'],
    can: [],
  },
  {
    // a tab's words edited in place, kept as the person's own draft until Save version or Discard
    name: 'window: edit a tab',
    by: 'person',
    changes: 'module',
    where: ['POST /api/rows/:row/tabs/:tab/draft', 'POST /api/rows/:row/tabs/:tab/draft/discard'],
    can: [],
  },
  {
    name: 'window: automations',
    by: 'person',
    changes: 'module',
    where: [
      'POST /api/automations/:id',
      'POST /api/automations/:id/run',
      'POST /api/automations/:id/again',
      'POST /api/modules/:id/automations',
      'POST /api/agents/:id/automations',
      'POST /api/automations/:id/change',
      'POST /api/automations/:id/remove',
      'POST /api/automations/:id/agent',
    ],
    can: [],
  },
  {
    name: 'alpha: an agent’s automations',
    by: 'alpha',
    changes: 'module',
    where: ['tool automation'],
    can: [],
  },
  {
    name: 'window: install or pack',
    by: 'person',
    changes: 'module',
    where: [
      'POST /api/kits',
      'POST /api/kits/pack',
      'POST /api/connectors',
      'POST /api/connectors/pack',
      'DELETE /api/connectors/:name',
    ],
    can: [],
  },
  {
    name: 'window: admin',
    by: 'person',
    changes: 'module',
    where: [
      'POST /api/data/restore',
      'POST /api/data/import',
      'POST /api/model',
      'POST /api/workspace',
      'POST /api/story/:chapter',
      'POST /api/setup/signin',
      'POST /api/setup/signin/code',
      'POST /api/setup/settings',
      'POST /api/setup/prepare',
      'POST /api/setup/awake',
      'POST /api/sign-in-apps/:provider',
    ],
    can: [],
  },
  {
    name: 'kit: install and update',
    by: 'kit',
    changes: 'module',
    where: ['modules/kits/install.ts'],
    can: ['addField'],
  },
  {
    name: 'connector: its tables',
    by: 'connector',
    changes: 'module',
    where: [
      'connectors/places.ts',
      'POST /api/connections',
      'DELETE /api/connections/:id',
      'POST /api/connections/:id/sign-in',
      'POST /api/connect/accounts/delete',
      'tool connect',
      'plugin connect',
      'bridge lend',
    ],
    can: [],
  },
  {
    name: 'plugin: its own module',
    by: 'plugin',
    changes: 'module',
    where: ['plugins/plugins.ts keepKits'],
    can: [],
  },
]

// What writes, but changes neither a row nor a module, and why it is not a door.
export const NOT_DOORS: Record<string, string> = {
  'POST /api/home/apps/:table':
    "the apps on a person's own Home, a preference, never a row or a module",
  'POST /api/agents/:id/memories': "an agent's memory, which is no row or module",
  'POST /api/memories': 'a memory, which is no row or module',
  'POST /api/rows/:id/memories': 'a memory about a row, which changes no value of the row',
  'POST /api/rows/:row/discussion':
    'a line said on a row’s discussion, kept beside the row and never a value of it (A8, rules A7)',
  'POST /api/says/:id': 'a line of a row’s discussion changed, never a value of the row (rules A7)',
  'POST /api/says/:id/remove':
    'a line of a row’s discussion removed, never a value of the row (rules A7)',
  'POST /api/says/:id/back':
    'a removed line of a row’s discussion brought back, never a value of the row (rules A7)',
  'POST /api/for-you/seen':
    'what reached this person marked seen, never a value of a row (rules A8)',
  'POST /api/cards/clear':
    'a waiting card off this person’s Home or back on it: it still waits, and no row or answer changes',
  'POST /api/rows/:row/drawn/default':
    'an answer the person sees on the row, kept as theirs in the table of defaults its module names, as typing it there is (rules W21)',
  'POST /api/rows/:row/move':
    'a value the person could type there, set to a choice its module names (held by D24)',
  'POST /api/rows/:row/move/back': 'Undo of a move, only while the row holds what it left (D24)',
  'POST /api/rows/:row/right':
    'a value that looked wrong as it came in said to be right, kept beside the row, the value as it was (rules D23)',
  'POST /api/rows/:row/switch':
    'a source switched off or on, kept by the core beside the row and never a value of it (workflows, call 5)',
  'POST /api/memories/:id': "an agent's memory, which is no row or module",
  'POST /api/memories/:id/remove': "an agent's memory, which is no row or module",
  'POST /api/memories/:id/back': "an agent's memory, which is no row or module",
  'POST /api/agents/:id/undo': "an agent's own folder, which is no module",
  'POST /api/agents/:id/remove': 'an agent, which is no row or module',
  'POST /api/agents/:id/model': 'the model an agent runs on, which is no row or module',
  'POST /api/agents/:id/seen': 'the person opened an agent’s chat, kept with them',
  'POST /api/agents/:id/propose':
    "the person's message to the Chief of staff proposing an agent's instructions; the Chief of staff changes them through its own tool, under G1",
  'POST /api/agents/:id/sites/remove': "a site off an agent's list, which is no row or module",
  'tool memory': "an agent's memory, which is no row or module",
  'tool say':
    'a line of a row’s discussion, kept beside the row and never a value of it (rules A7)',
  'tool list_agents': 'reads the team',
  'tool ask_agent': 'asks another agent, whose own turn goes through these doors',
  'tool browse':
    'works a website as the person, in their own profile; it writes no row or module, and what it puts in a site asks first',
  'tool answer': 'answers the agent that asked',
  'POST /api/modules/:id/checks':
    "runs a module's own checks, each in a world of its own on made-up rows; nothing of the firm's changes",
  'tool build':
    "puts a build's brief or its Ready on a card for the person; what the build makes goes through these doors",
  'tool stop_agent': 'calls off an ask',
  'POST /api/undo/preview': 'says what a revert would do, and does nothing',
  'POST /api/modules/:id/export':
    'a module sent out as a file the browser saves; nothing here changes but its line in Logs (M10)',
  'POST /api/kits/pack/look': 'says what a pack would bring, and installs nothing',
  'tool export':
    'a file made for the person from their conversation, theirs alone (F1); it writes no row or module',
  'POST /api/made/:id/retry': 'a file made for the person again, from what it read (F1)',
  'DELETE /api/files/:hash':
    'a file made for the person deleted by them, which is no row or module',
  'POST /api/session': 'a person signing in',
  'POST /api/session/out': 'a person signing out',
  'POST /api/session/link': 'a person setting their password from a link',
  'POST /api/session/password': 'a person changing their own password',
  'POST /api/session/visit':
    'whoever runs a hosted Alpha coming into a space with the machine’s one-time code (rules A10)',
  'POST /api/visit': 'their visit from looking to making changes, and back (rules A10)',
  'POST /api/visits': 'the machine asking a space for that code (rules A10)',
  'POST /api/accounts': 'the owner adding a person who may sign in',
  'POST /api/story/:chapter/skip': 'how far a person has gone through Set up Alpha, kept with them',
  'POST /api/story/decline': 'Set up Alpha put off by a person, kept with them',
  'POST /api/story/reopen': 'Set up Alpha opened again by a person, kept with them',
  'POST /api/story/apps/remove': 'an app left out of a person’s Apps you use, kept with them',
  'POST /api/connect/apps/restore':
    'an app left out brought back to a person’s list, kept with them',
  'POST /api/syncs':
    'what of a connection is kept in Alpha, switched on or off by its person; what lands comes through the connector’s own door (rules D22)',
  'tool sync':
    'what of a connection is kept in Alpha, only on the person’s own words (rules D22); what lands comes through the connector’s own door',
  'POST /api/connections/:id/disconnect':
    'a connection paused by its person and its sign-in forgotten; nothing it read is touched',
  'POST /api/accounts/:id/link': 'the owner making a new sign-in link',
  'POST /api/accounts/:id/remove': 'the owner removing a person’s way in; their history stays',
  'POST /api/runs/:id/stop': 'stops a run under way; what it wrote stays',
  'POST /api/connections/:id/allow': 'a host a connection may reach, held by its gate',
  'POST /api/computers/link': 'a pairing link for the person’s next computer',
  'POST /api/computers/:id/pick':
    'asks a computer to open its own folder picker; what is picked there comes through the connector’s door',
  'POST /api/computers/:id/reader':
    'asks a computer to turn one of its readers on or off, which it says there; what it reads comes through the connector’s door',
  'POST /api/bridge/pair':
    'a computer paired with its link; what it lends goes through the connector’s door',
  'DELETE /api/computers/:id': 'a person’s computer removed; what it lent stops, kept',
  'POST /api/layout': 'how the person left the window',
  'POST /api/activity/seen': 'the mark of what the person has seen in Activity',
  'POST /api/appearance': 'how the window looks to the person',
  'POST /api/modules/:id/pages/:name/ask': 'a question about a page, answered in a conversation',
  'POST /api/modules/:id/pages/:name/pdf': 'a page printed',
  'POST /api/rules/:id/*': 'a boundary’s switch, or a noticed one approved, which the gates hold',
  'POST /api/rules/:id/words': 'the person’s words to the Chief of staff, whose Save card writes',
  'POST /api/rules/:id/remove': 'a line of the firm’s deleted, which the gates hold',
  'POST /api/rules/:id/back': 'a line of the firm’s brought back, which the gates hold',
  'POST /api/files/:hash/find': 'finds where sentences stand in a PDF, which writes nothing',
  'POST /api/sites/sign-in': 'a Sign in card the person asked for, which writes nothing',
  'POST /api/sites/sign-out': 'a person signing out of a site, which is no row or module',
  'POST /api/rules/ask-before-sites':
    'the owner’s choice whether new sites ask, which the gates hold',
  'POST /api/automations/when': 'says how a time reads, and does nothing',
  'POST /api/model/token': 'how a server reaches Claude, which is no row or module',
  'DELETE /api/model/token': 'a server’s Claude token taken off it, which is no row or module',
  'tool nothing_to_report': 'a scheduled run saying it found nothing',
  'POST /api/tasks/clear-completed': 'a person’s own view of Home, which is no row or module',
  'POST /api/tasks/:id/run': 'runs a task’s agent again, whose writes go through the gates',
  'POST /api/how': 'a How to work line written in place, the person’s words as typed',
  'POST /api/how/:id': 'a How to work line, the person’s words',
  'POST /api/how/:id/*': 'a How to work line switched off (kept, not followed) or on again',
  'POST /api/text/:table/offered':
    'a kit’s newer wording of a line taken in its place or dismissed, on the person’s word',
  'POST /api/agents/:id/earlier/remove':
    'a kit agent’s earlier instructions removed from beside its kit’s, on the person’s word',
  'POST /api/text/:table/keep':
    'a line of a table written as text: its row is the reading of the person’s words, on a table no other door writes',
  'POST /api/text/:table/remove': 'a line of a table written as text deleted, its reading with it',
  'POST /api/text/:table/yours': 'a line made the person’s own, its row unchanged',
  'POST /api/fit/:table/save':
    'the lines of what fits saved whole: each row’s fit is worked out from them, never over what the person set',
  'POST /api/fit/:table/try': 'a change of what fits tried and shown; no row and no line changes',
  'POST /api/fit/:table/why': 'why a row was wrong, read into a line to look at; nothing is kept',
  'POST /api/data/backup': 'a copy of the world; nothing in it changes',
  'POST /api/data/export': 'the person’s data taken out; nothing in it changes',
  'POST /api/say': 'a message to Alpha; what Alpha does goes through its tools, each a door',
  'POST /api/stop': 'stops Alpha’s reply',
  'POST /api/tables/:id/rows/goes': 'says what a removal takes with it, and does nothing',
  'POST /api/tables/:id/export': 'a table taken out as a file',
  'POST /api/tables/:id/views': 'a saved list, the person’s own arrangement',
  'PUT /api/views/:id': 'a saved list, the person’s own arrangement',
  'DELETE /api/views/:id': 'a saved list, the person’s own arrangement',
  'tool query': 'reads',
  'tool search': 'reads',
  'tool look': 'reads',
  'tool guide': 'reads',
  'tool ask': 'a card to the person',
  'tool rule': 'a rule for the gates, on the person’s yes',
  'tool run':
    'a try runs in a world of its own (D14); a run on the person’s words starts an automation, whose script is the automation’s door',
  'plugin person': 'reads',
  'plugin rows': 'reads',
  'plugin catalogue': 'reads',
  'plugin people': 'reads',
  'plugin connectorTool': 'a connector’s tool, through the connector’s own gate',
  'plugin ask': 'one question to the model',
  'plugin own.rows': 'reads',
  'plugin route': 'a route of its own, whose writes are its host’s calls',
  'plugin chapter': 'a chapter of its own in Set up Alpha, whose writes are its host’s calls',
  'plugin workspace': 'reads',
  'plugin reopen': 'a chapter of its own opened again for a person in Set up Alpha, kept with them',
  'plugin keep':
    'lines the person kept on its chapter’s screen, written to How to work as theirs, which no row or module holds',
  'plugin startBlock': 'words at the start of a conversation',
  'plugin journal': 'a line of what the plugin did, never beside a change',
  'plugin tools': 'tools for an agent its kit carries, whose writes are its host’s calls (P2)',
  'plugin question': 'a question card in its own agent’s chat, which no row or module holds',
  'plugin answer': 'reads',
  'plugin files': 'reads',
  'plugin read':
    'a connector’s read now, as Sync does it, which writes through the connector’s own sync',
  'plugin activity': 'reads',
  'plugin converse': 'a turn in its own agent’s chat with the person, which writes nothing itself',
  'plugin howToWork':
    'a card of its own rows, decided by the person through the cards’ door; How to work, which is no row or module, written only on their Keep (P2)',
}

export function door(name: string): Door {
  const d = DOORS.find((x) => x.name === name)
  if (!d) throw new Error(`There is no door called ${name} in core/src/rules/doors.ts.`)
  return d
}
