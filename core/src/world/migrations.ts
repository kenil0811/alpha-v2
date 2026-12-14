// The world's shape, every version in the order it runs; `schema.ts` runs them.
// One version today: schema.sql, edited directly until the first client is installed. From that day
// a change is a numbered migration here, SQL or code, after it.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Db } from './db.ts'
import { numbers } from './shape/numbers.ts'

export const SCHEMA = readFileSync(join(import.meta.dirname, 'schema.sql'), 'utf8')

// A person's paired computers and the one-time links that pair them, as schema.sql has them too.
const COMPUTERS = `
CREATE TABLE IF NOT EXISTS computers (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  platform TEXT NOT NULL,
  public_key TEXT NOT NULL,
  paired_at TEXT NOT NULL,
  last_seen_at TEXT,
  removed_at TEXT
);
CREATE TABLE IF NOT EXISTS computer_links (
  code_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  made_at TEXT NOT NULL,
  until TEXT NOT NULL,
  used_at TEXT
);
`

// What each connection's reads brought, by table ('files' for the files they kept), as schema.sql
// has it too.
export const READ_TOTALS = `
CREATE TABLE IF NOT EXISTS read_totals (
  connection_id TEXT NOT NULL,
  tbl TEXT NOT NULL,
  name TEXT NOT NULL,
  read INTEGER NOT NULL DEFAULT 0,
  added INTEGER NOT NULL DEFAULT 0,
  changed INTEGER NOT NULL DEFAULT 0,
  same INTEGER NOT NULL DEFAULT 0,
  skipped INTEGER NOT NULL DEFAULT 0,
  left_out INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (connection_id, tbl)
) STRICT;
`

export const MIGRATIONS: (string | ((db: Db) => void))[] = [
  SCHEMA,
  // 2, 15 Nov 2026: where a connection's sign-in went, as its provider names it (a QuickBooks
  // company); a world made from schema.sql has it already
  (db) => {
    const has = (
      db.prepare("SELECT name FROM pragma_table_info('connections')").all() as {
        name: string
      }[]
    ).some((c) => c.name === 'place')
    if (!has) db.exec('ALTER TABLE connections ADD COLUMN place TEXT')
  },
  // 3, 16 Nov 2026: a person's paired computers (the Bridge), their one-time pairing links, and
  // the computer a connection runs on; a world made from schema.sql has them already
  (db) => {
    const cols = (
      db.prepare("SELECT name FROM pragma_table_info('connections')").all() as { name: string }[]
    ).map((c) => c.name)
    if (!cols.includes('computer')) db.exec('ALTER TABLE connections ADD COLUMN computer TEXT')
    db.exec(COMPUTERS)
  },
  // 4, 18 Nov 2026: what a connection's last read left out on the never-use list (rules N1); a
  // world made from schema.sql has it already
  (db) => {
    const cols = (
      db.prepare("SELECT name FROM pragma_table_info('connections')").all() as { name: string }[]
    ).map((c) => c.name)
    if (!cols.includes('left_out')) db.exec('ALTER TABLE connections ADD COLUMN left_out INTEGER')
  },
  // 5, 19 Nov 2026: the plugin whose kit a module is (rules P1); a world made from schema.sql has it
  // already
  (db) => {
    const cols = (
      db.prepare("SELECT name FROM pragma_table_info('kits')").all() as { name: string }[]
    ).map((c) => c.name)
    if (!cols.includes('plugin')) db.exec('ALTER TABLE kits ADD COLUMN plugin TEXT')
  },
  // 6, 19 Nov 2026: a card's help, what its ⓘ says (ui-rules R10); a world made from schema.sql
  // has it already
  (db) => {
    const cols = (
      db.prepare("SELECT name FROM pragma_table_info('cards')").all() as { name: string }[]
    ).map((c) => c.name)
    if (!cols.includes('help')) db.exec('ALTER TABLE cards ADD COLUMN help TEXT')
  },
  // 7, 22 Nov 2026: how a table's kit says it first opens (a calendar for Events); a world made
  // from schema.sql has it already
  (db) => {
    const cols = (
      db.prepare("SELECT name FROM pragma_table_info('tables')").all() as { name: string }[]
    ).map((c) => c.name)
    if (!cols.includes('start_view')) db.exec('ALTER TABLE tables ADD COLUMN start_view TEXT')
  },
  // 8, 22 Nov 2026: the grey values a person turned down (✕); a world made from schema.sql has it
  // already
  (db) => {
    db.exec(`CREATE TABLE IF NOT EXISTS turned_down (
  record_id TEXT NOT NULL REFERENCES records (id),
  field_id TEXT NOT NULL,
  value TEXT NOT NULL,
  at TEXT NOT NULL,
  PRIMARY KEY (record_id, field_id, value)
) STRICT`)
  },
  // 9, 22 Nov 2026: every module, table and row numbered (1.3.4), each from a counter that only
  // goes up (shape/numbers.ts)
  numbers,
  // 10, 22 Nov 2026: the module People and Organizations live in reads Network (its kit's title);
  // its lasting key stays People. A name the person gave it is theirs, and a Network already there
  // leaves it as it is.
  (db) => {
    db.exec(`UPDATE modules SET name = 'Network' WHERE key = 'People' AND name = 'People'
      AND NOT EXISTS (SELECT 1 FROM modules AS o WHERE o.id != modules.id
        AND (lower(o.name) = 'network' OR o.slug = 'network'))`)
  },
  // 11, 22 Nov 2026: Set up Alpha, each person's way through it (world/story.ts). Everyone already
  // in an Alpha that was live before it came is marked done, so no one is pushed into it.
  (db) => {
    db.exec(`CREATE TABLE IF NOT EXISTS story (
  user_id TEXT PRIMARY KEY REFERENCES users (id),
  chapters TEXT NOT NULL DEFAULT '{}',
  done_at TEXT,
  declined_at TEXT
) STRICT`)
    db.prepare('INSERT OR IGNORE INTO story (user_id, done_at) SELECT id, ? FROM users').run(
      new Date().toISOString(),
    )
  },
  // 12, 24 Nov 2026: what each connection's reads brought, kept as running totals by table
  // (connectors/tally.ts), and how many reads it had and how many failed; What Alpha read reads
  // them. Backfilled from the journal: the reads and failures each read's line names, and the rows
  // its landed lines added and changed; what a read met and left out before this was not counted.
  (db) => {
    db.exec(READ_TOTALS)
    const cols = (
      db.prepare("SELECT name FROM pragma_table_info('connections')").all() as { name: string }[]
    ).map((c) => c.name)
    if (!cols.includes('reads'))
      db.exec('ALTER TABLE connections ADD COLUMN reads INTEGER NOT NULL DEFAULT 0')
    if (!cols.includes('reads_failed'))
      db.exec('ALTER TABLE connections ADD COLUMN reads_failed INTEGER NOT NULL DEFAULT 0')
    db.exec(`UPDATE connections SET
      reads = (SELECT count(*) FROM journal WHERE kind = 'connection_read'
        AND json_extract(data, '$.connection') = connections.id),
      reads_failed = (SELECT count(*) FROM journal WHERE kind = 'connection_read'
        AND json_extract(data, '$.connection') = connections.id
        AND json_extract(data, '$.state') = 'failed')`)
    db.exec(`INSERT OR IGNORE INTO read_totals (connection_id, tbl, name, added, changed)
      SELECT c.id, json_extract(j.data, '$.table'), coalesce(t.name, 'A table'),
        sum(coalesce(json_extract(j.data, '$.added'), 0)),
        sum(coalesce(json_extract(j.data, '$.changed'), 0))
      FROM journal j
      JOIN connections c ON c.connector = json_extract(j.data, '$.connector')
        AND c.account = json_extract(j.data, '$.account')
      LEFT JOIN tables t ON t.id = json_extract(j.data, '$.table')
      WHERE j.kind = 'landed' AND json_extract(j.data, '$.table') IS NOT NULL
      GROUP BY c.id, json_extract(j.data, '$.table')`)
  },
  // 13, 29 Nov 2026: what a card's asker recommends and why, and a decision's what, amount, owner
  // and date (rules C1, C2); a world made from schema.sql has them already
  (db) => {
    const cols = (
      db.prepare("SELECT name FROM pragma_table_info('cards')").all() as { name: string }[]
    ).map((c) => c.name)
    for (const c of ['recommends', 'why', 'decision'])
      if (!cols.includes(c)) db.exec(`ALTER TABLE cards ADD COLUMN ${c} TEXT`)
  },
  // 14, 30 Nov 2026: tabs on a table's rows, as each module lists them (tabs on every row, step 1);
  // a world made from schema.sql has the table already
  (db) => {
    db.exec(`CREATE TABLE IF NOT EXISTS tabs (
      id TEXT PRIMARY KEY,
      module_id TEXT NOT NULL REFERENCES modules (id),
      table_id TEXT NOT NULL REFERENCES tables (id),
      key TEXT NOT NULL,
      title TEXT NOT NULL,
      grp TEXT,
      place INTEGER NOT NULL,
      page TEXT NOT NULL,
      maker TEXT,
      shows_when TEXT,
      linked_field TEXT,
      UNIQUE (module_id, key)
    )`)
    db.exec('CREATE INDEX IF NOT EXISTS tabs_table ON tabs (table_id)')
  },
  // 15, 30 Nov 2026: a tab's kept results and where each make stands, its choosers, and the tab a
  // make's spend was for (tabs on every row, step 2); a world made from schema.sql has them already
  (db) => {
    const cols = (t: string) =>
      (db.prepare(`SELECT name FROM pragma_table_info('${t}')`).all() as { name: string }[]).map(
        (c) => c.name,
      )
    if (!cols('tabs').includes('choosers')) db.exec('ALTER TABLE tabs ADD COLUMN choosers TEXT')
    if (!cols('spend').includes('tab_id')) db.exec('ALTER TABLE spend ADD COLUMN tab_id TEXT')
    db.exec(`CREATE TABLE IF NOT EXISTS tab_results (
      id TEXT PRIMARY KEY,
      tab_id TEXT NOT NULL REFERENCES tabs (id),
      record_id TEXT NOT NULL,
      table_id TEXT NOT NULL,
      choice TEXT NOT NULL DEFAULT '{}',
      kind TEXT NOT NULL CHECK (kind IN ('current', 'previous', 'saved')),
      name TEXT,
      data TEXT NOT NULL,
      format INTEGER NOT NULL DEFAULT 1,
      fingerprint TEXT,
      made_by TEXT NOT NULL,
      made_at TEXT NOT NULL,
      run_id TEXT
    )`)
    db.exec(
      'CREATE INDEX IF NOT EXISTS tab_results_row ON tab_results (record_id, tab_id, choice, kind)',
    )
    db.exec(`CREATE TABLE IF NOT EXISTS tab_makes (
      tab_id TEXT NOT NULL,
      record_id TEXT NOT NULL,
      choice TEXT NOT NULL DEFAULT '{}',
      state TEXT NOT NULL CHECK (state IN ('making', 'failed', 'cannot', 'done')),
      words TEXT,
      step TEXT,
      run_id TEXT,
      started_at TEXT NOT NULL,
      finished_at TEXT,
      PRIMARY KEY (tab_id, record_id, choice)
    )`)
  },
  // 16: saved versions (tabs on every row, step 3): a result's origin, the result an edit started
  // from, the page a saved version was drawn with and, sent, where it went; tab_drawings keeps those
  // pages. tab_results is made again without its reference to tabs, so a saved version outlives a
  // tab its kit drops (call 31): what it held is copied over as it was
  (db) => {
    const cols = (
      db.prepare("SELECT name FROM pragma_table_info('tab_results')").all() as {
        name: string
      }[]
    ).map((c) => c.name)
    if (!cols.includes('origin')) {
      db.exec(`CREATE TABLE tab_results_16 (
        id TEXT PRIMARY KEY,
        tab_id TEXT NOT NULL,
        record_id TEXT NOT NULL,
        table_id TEXT NOT NULL,
        choice TEXT NOT NULL DEFAULT '{}',
        kind TEXT NOT NULL CHECK (kind IN ('current', 'previous', 'saved')),
        name TEXT,
        data TEXT NOT NULL,
        format INTEGER NOT NULL DEFAULT 1,
        fingerprint TEXT,
        made_by TEXT NOT NULL,
        made_at TEXT NOT NULL,
        run_id TEXT,
        origin TEXT NOT NULL DEFAULT 'made' CHECK (origin IN ('made', 'edited')),
        based_on TEXT,
        drawing TEXT,
        sent TEXT
      )`)
      db.exec(`INSERT INTO tab_results_16 (id, tab_id, record_id, table_id, choice, kind, name, data,
        format, fingerprint, made_by, made_at, run_id)
        SELECT id, tab_id, record_id, table_id, choice, kind, name, data, format, fingerprint,
        made_by, made_at, run_id FROM tab_results`)
      db.exec('DROP TABLE tab_results')
      db.exec('ALTER TABLE tab_results_16 RENAME TO tab_results')
      db.exec(
        'CREATE INDEX IF NOT EXISTS tab_results_row ON tab_results (record_id, tab_id, choice, kind)',
      )
    }
    db.exec(`CREATE TABLE IF NOT EXISTS tab_drawings (
      hash TEXT PRIMARY KEY,
      tab_id TEXT NOT NULL,
      html TEXT NOT NULL,
      kept_at TEXT NOT NULL
    )`)
  },
  // 17: a person's edits to a tab's words before Save version (tabs on every row, step 3, Kenil's
  // look of 30 Nov: words edited in place on the tab)
  (db) => {
    db.exec(`CREATE TABLE IF NOT EXISTS tab_drafts (
  tab_id TEXT NOT NULL,
  record_id TEXT NOT NULL,
  choice TEXT NOT NULL DEFAULT '{}',
  user_id TEXT NOT NULL,
  based_on TEXT,
  data TEXT NOT NULL,
  at TEXT NOT NULL,
  PRIMARY KEY (tab_id, record_id, choice, user_id)
)`)
  },
  // 18: what a tab relies on, as its module.yaml says (tabs on every row, step 6)
  (db) => {
    const cols = (
      db.prepare("SELECT name FROM pragma_table_info('tabs')").all() as {
        name: string
      }[]
    ).map((c) => c.name)
    if (!cols.includes('relies_on')) db.exec('ALTER TABLE tabs ADD COLUMN relies_on TEXT')
  },
  // 19: memory is the whole Alpha's (memory step 1, 1 Dec): a memory is the firm's or one person's,
  // read by every agent, saying which agent learned it. Kenil's word: start clean, so the table is
  // made anew in its new shape and nothing is carried over
  (db) => {
    db.exec(`DROP TRIGGER IF EXISTS agent_memories_indexed;
DROP TRIGGER IF EXISTS agent_memories_gone;
DROP TRIGGER IF EXISTS agent_memories_changed;
DROP TABLE IF EXISTS agent_memories_fts;
DROP INDEX IF EXISTS agent_memories_one;
DROP TABLE IF EXISTS agent_memories;
CREATE TABLE agent_memories (
  id TEXT PRIMARY KEY,
  user_id TEXT, -- whose: one person's; none, the firm's
  text TEXT NOT NULL,
  normalized TEXT NOT NULL,
  essential INTEGER NOT NULL DEFAULT 0,
  origin TEXT NOT NULL CHECK (origin IN ('agent', 'person')),
  learned_by TEXT, -- the agent that saved it; none when a person wrote it
  only_agent TEXT, -- read by this one agent alone: a fact about its own work
  row_id TEXT, -- the row it is about (memory step 4)
  until TEXT, -- the day after which it has ended (memory step 2)
  replaced_by TEXT, -- the newer memory that took its place (memory step 2)
  replaced_at TEXT,
  said_by TEXT,
  turn_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  removed_at TEXT -- deleted by a person: kept so Undo brings it back, never read again
);
CREATE UNIQUE INDEX agent_memories_one ON agent_memories (COALESCE(user_id, ''), COALESCE(only_agent, ''), normalized) WHERE removed_at IS NULL AND replaced_by IS NULL;
CREATE INDEX agent_memories_learned ON agent_memories (learned_by);
CREATE VIRTUAL TABLE agent_memories_fts USING fts5 (text, content = 'agent_memories', content_rowid = 'rowid', tokenize = 'porter unicode61');
CREATE TRIGGER agent_memories_indexed AFTER INSERT ON agent_memories BEGIN INSERT INTO agent_memories_fts (rowid, text) VALUES (new.rowid, new.text); END;
CREATE TRIGGER agent_memories_gone AFTER DELETE ON agent_memories BEGIN INSERT INTO agent_memories_fts (agent_memories_fts, rowid, text) VALUES ('delete', old.rowid, old.text); END;
CREATE TRIGGER agent_memories_changed AFTER UPDATE OF text ON agent_memories BEGIN INSERT INTO agent_memories_fts (agent_memories_fts, rowid, text) VALUES ('delete', old.rowid, old.text); INSERT INTO agent_memories_fts (rowid, text) VALUES (new.rowid, new.text); END;`)
  },
  // 20, 6 Dec 2026: workflows (step 2): an automation's steps, a step's run under its workflow's
  // run, and a source switched off on its row; a world made from schema.sql has them
  (db) => {
    const cols = (table: string) =>
      (
        db.prepare(`SELECT name FROM pragma_table_info('${table}')`).all() as { name: string }[]
      ).map((c) => c.name)
    if (!cols('automations').includes('steps'))
      db.exec('ALTER TABLE automations ADD COLUMN steps TEXT')
    const runs = cols('runs')
    if (!runs.includes('parent')) db.exec('ALTER TABLE runs ADD COLUMN parent TEXT')
    if (!runs.includes('step')) db.exec('ALTER TABLE runs ADD COLUMN step TEXT')
    db.exec(`CREATE INDEX IF NOT EXISTS runs_parent ON runs (parent);
CREATE TABLE IF NOT EXISTS row_switches (
  record_id TEXT PRIMARY KEY,
  off_at TEXT NOT NULL,
  off_by TEXT
);`)
  },
  // 21, 8 Dec 2026: whether a kit's last pack was signed, for Module details (export, call 14); a
  // world made from schema.sql has it already
  (db) => {
    const cols = (
      db.prepare("SELECT name FROM pragma_table_info('kits')").all() as { name: string }[]
    ).map((c) => c.name)
    if (!cols.includes('signed')) db.exec('ALTER TABLE kits ADD COLUMN signed INTEGER')
  },
  // 22, 8 Dec 2026: files made from a conversation (Export, files step 3): who a file was made
  // for, and each one's making; a world made from schema.sql has them
  (db) => {
    const cols = (
      db.prepare("SELECT name FROM pragma_table_info('files')").all() as { name: string }[]
    ).map((c) => c.name)
    if (!cols.includes('made_for')) db.exec('ALTER TABLE files ADD COLUMN made_for TEXT')
    db.exec(`CREATE TABLE IF NOT EXISTS made_files (
  id TEXT PRIMARY KEY,
  made_for TEXT NOT NULL,
  agent TEXT,
  turn TEXT,
  name TEXT NOT NULL,
  spec TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('making', 'made', 'failed')),
  progress TEXT NOT NULL,
  sheets TEXT NOT NULL,
  file_hash TEXT,
  problem TEXT,
  again_of TEXT,
  started_at TEXT NOT NULL,
  ended_at TEXT
);
CREATE INDEX IF NOT EXISTS made_files_for ON made_files (made_for, started_at);`)
  },
  // 23, 10 Dec 2026: a discussion on every row (A8); a world made from schema.sql has it
  (db) => {
    db.exec(`CREATE TABLE IF NOT EXISTS row_says (
  id TEXT PRIMARY KEY,
  record_id TEXT NOT NULL,
  by_kind TEXT NOT NULL CHECK (by_kind IN ('person', 'alpha', 'automation')),
  by_id TEXT,
  words TEXT NOT NULL,
  created_at TEXT NOT NULL,
  changed_at TEXT,
  changed_by TEXT,
  removed_at TEXT
);
CREATE INDEX IF NOT EXISTS row_says_record ON row_says (record_id, created_at);`)
  },
  // 24, 10 Dec 2026: members as People, and what reaches a member (A8); a world made from
  // schema.sql has them
  (db) => {
    db.exec(`CREATE TABLE IF NOT EXISTS member_people (
  user_id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS for_you (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('tagged', 'owner', 'task')),
  record_id TEXT,
  say_id TEXT,
  task_id TEXT,
  by_kind TEXT NOT NULL,
  by_id TEXT,
  words TEXT NOT NULL,
  at TEXT NOT NULL,
  seen_at TEXT
);
CREATE INDEX IF NOT EXISTS for_you_user ON for_you (user_id, seen_at, at);`)
  },
  // 25, 12 Dec 2026: what of a connection is kept in Alpha, nothing for one made from now on; the
  // ones there keep what they kept. A world made from schema.sql has it
  (db) => {
    const cols = (
      db.prepare("SELECT name FROM pragma_table_info('connections')").all() as { name: string }[]
    ).map((c) => c.name)
    if (!cols.includes('keeps')) db.exec('ALTER TABLE connections ADD COLUMN keeps TEXT')
  },
  // 26, 13 Dec 2026: values that do not look like what their field holds (rules D23). A world made
  // from schema.sql has them
  (db) => {
    db.exec(`CREATE TABLE IF NOT EXISTS doubts (
  record_id TEXT NOT NULL REFERENCES records (id),
  field_id TEXT NOT NULL,
  value TEXT NOT NULL,
  why TEXT NOT NULL,
  run_id TEXT,
  at TEXT NOT NULL,
  settled_at TEXT,
  settled_by TEXT,
  PRIMARY KEY (record_id, field_id)
) STRICT;`)
  },
  // 27, 14 Dec 2026: a tab Alpha draws itself, from what its module says of it (Drawn in the kit
  // format). A world made from schema.sql has it
  (db) => {
    const cols = (
      db.prepare("SELECT name FROM pragma_table_info('tabs')").all() as { name: string }[]
    ).map((c) => c.name)
    if (cols.length && !cols.includes('draws')) db.exec('ALTER TABLE tabs ADD COLUMN draws TEXT')
  },
  // 28, 14 Dec 2026: the rows that wait their turn of a workflow that works each on its own (rules W22)
  (db) => {
    db.exec(`CREATE TABLE IF NOT EXISTS rows_waiting (
  automation_id TEXT NOT NULL REFERENCES automations (id) ON DELETE CASCADE,
  record_id TEXT NOT NULL,
  at TEXT NOT NULL,
  run_id TEXT,
  tries INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (automation_id, record_id)
);`)
  },
  // 29, 14 Dec 2026: a card the person cleared off their Home, still waiting where it is answered
  (db) => {
    const cols = (
      db.prepare("SELECT name FROM pragma_table_info('cards')").all() as { name: string }[]
    ).map((c) => c.name)
    if (cols.length && !cols.includes('cleared_at'))
      db.exec('ALTER TABLE cards ADD COLUMN cleared_at TEXT')
  },
  // 30, 14 Dec 2026: the visits of whoever runs a hosted Alpha (rules A10). A world made from schema.sql
  // has it
  (db) => {
    db.exec(`CREATE TABLE IF NOT EXISTS visits (
  hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id),
  until TEXT NOT NULL,
  came_at TEXT,
  fixing INTEGER NOT NULL DEFAULT 0,
  left_at TEXT
) STRICT;`)
  },
]
