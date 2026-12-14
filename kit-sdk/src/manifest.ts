// module.yaml and setup.yaml as the kit API says them: what a kit is, its tables and fields,
// where it sits, what it uses of other kits, who keeps it, and how its shape changed between
// versions. The core installs by this schema; `alpha kit check` reads it. Every part and every key
// carries its words (words.ts), from which docs/kit-format.md and the guide topics are made.
import { z } from 'zod'
import { CONDITION_OPS, FIELD_KINDS, SUMMARY_OPS, VIEW_KINDS } from './kinds.ts'
import { key, part } from './words.ts'

export const TONES = ['good', 'warn', 'bad', 'accent'] as const
export type Tone = (typeof TONES)[number]

const value = z.union([z.string(), z.number()]).nullable().optional()
export const Summary = part(
  z.object({
    of: key(z.string(), 'The table whose rows it sums up: rows that point at this row.'),
    through: key(
      z.string().optional(),
      'The field of that table that points at this row; left out, its one relation to this table.',
      'that table has more than one relation to this one.',
    ),
    op: key(
      z.enum(SUMMARY_OPS),
      'What it does with those rows: count them, or take the sum, the least (min), the most (max) or the latest of a field.',
    ),
    field: key(
      z.string().optional(),
      'The field it takes the sum, least, most or latest of; a count needs none.',
    ),
    by: key(
      z.string().optional(),
      'The date that says which row is the latest; left out, the row added last.',
      'op is latest and the rows carry a date of their own (an invoice date, a visit).',
    ),
    where: key(
      z
        .object({
          field: key(z.string(), 'The field of those rows the condition reads.'),
          op: key(
            z.enum(CONDITION_OPS),
            "How it compares, in the words of a list's filter: is, is_not, contains, gt, lt, between, before, after, in, empty, not_empty and the rest; none relative to today.",
          ),
          value: key(value, 'What it compares with.'),
          value2: key(value, 'The other end of a between.'),
          values: key(
            z.array(z.string()).optional(),
            'The choices an in, all_of or none_of takes.',
          ),
        })
        .optional(),
      'One condition the rows must meet to be counted.',
      'only some of the rows count: the open jobs, the unpaid invoices.',
    ),
  }),
  {
    title: 'A summary',
    description:
      'A field worked out from the rows of another table that point at this row: how many there are, or a field of theirs summed, its least, its most or its latest, where one condition holds. Worked out when read, never written.',
    when: "a row should show a figure about the rows linked to it (a customer's open jobs, a supplier's total this year) that would otherwise be counted by hand.",
  },
)

export const Field = part(
  z.object({
    name: key(z.string(), 'What the person calls it, as the column says it.'),
    kind: key(z.enum(FIELD_KINDS), 'What it holds: one of the field kinds below.'),
    choices: key(
      z.array(z.string()).optional(),
      "A choice's words, in the order the person meets them.",
    ),
    tones: key(
      z.record(z.string(), z.enum(TONES)).optional(),
      'A colour for some of the choices: good, warn, bad or accent, by choice.',
      'a choice is a state the person should notice at a glance (Overdue as bad, Paid as good).',
    ),
    default: key(
      z.string().optional(),
      'The choice a new row takes when it gives none (★), one of its choices.',
      'most new rows start in one state (New, Open).',
    ),
    relates_to: key(z.string().optional(), "A relation's table: the table its rows link to."),
    many: key(
      z.boolean().optional(),
      'A relation that holds a list of rows, or a choice that holds several (tags).',
      'one row can link to several (a job with several plumbers), or carry several tags at once.',
    ),
    summary: key(Summary.optional(), "A summary field's sum: see A summary."),
    per: key(
      z.enum(['person', 'company']).optional(),
      'On a person field: its table holds one row per person (or company). A second row for the same one is refused, and a merge of two people folds their rows into one.',
      'a table is one row for each person or company (a client file, a supplier card) rather than one row per event.',
    ),
    part_of: key(
      z.boolean().optional(),
      'On a relation to one row: its rows are part of that row, shown there, removed and brought back with it, never empty, and no tab of their own.',
      "its rows mean nothing without the row they belong to: an invoice's lines, a deal's documents.",
    ),
    indexed: key(
      z.boolean().optional(),
      'An index on it, so lists filtered on it stay quick.',
      'a large table is filtered on it often.',
    ),
    sensitive: key(
      z.boolean().optional(),
      'Its values never reach a journal line: "(kept out)" there instead.',
      'it holds what should not sit in a history: a bank account, a tax number, a health detail.',
    ),
    auto: key(
      z.boolean().optional(),
      "Set by the module's workflows and its rows' moves alone (a choice): the person reads it and cannot type over it, and a board by it is not dragged.",
      'it says where the work on the row stands, and a hand setting it would say what is not so (a stage only the work itself reaches).',
    ),
    kept: key(
      z.boolean().optional(),
      "Kept by the module's scripts for their own use: never shown in a list, a row's panel, its page or a form, and never typed into; its scripts read and write it as any field.",
      'a script must remember something about each row between runs that means nothing to a person (what a row held when it last looked).',
    ),
    key: key(
      z.string().optional(),
      "The kit's lasting name for the field, by which scripts and updates find it whatever the person renames it to; its name when left out.",
      "always, in a kit: scripts read fields by key, so a person's rename breaks nothing (rule M5).",
    ),
    about: key(
      z.string().optional(),
      'One sentence on what the field means: its unit, where it comes from, what empty means. Read by the model before it queries the table.',
    ),
  }),
  {
    title: 'A field',
    description: 'One column of a table, of one kind, with one sentence on what it means.',
    when: 'a table keeps one more fact about each row. A passing fact about one row is a memory about that row instead; a figure the module filters, sums or acts on is a field.',
  },
)

// How a setup table is written as text. Its lines either measure a table or set terms (29 Nov:
// a module's settings are lines among its rules, never a sentence of their own).
export const TextSpec = part(
  z
    .object({
      heading: key(
        z.string().optional(),
        'The choice field that each heading sets on the rows read from its lines.',
        'the headings mean something the module reads (a check that only warns, one that stops).',
      ),
      headings: key(
        z.record(z.string(), z.string()),
        'Each heading the person writes lines under, with the value it sets in heading (or its own words again when there is no heading field).',
      ),
      measures: key(
        z.string().optional(),
        "The table its lines check: one of the module's own tables, by name.",
        'the lines are checks of rows (an invoice over 5,000 needs approval).',
      ),
      field: key(
        z.string().optional(),
        "The field that holds the name of the measured table's field a line checks.",
      ),
      test: key(
        z.string().optional(),
        'The choice field that holds the test a line makes. Its choices include the tests code knows: At most, At least, Is one of, Is not one of, Mentions, Does not mention.',
      ),
      value: key(z.string().optional(), 'The field that holds the value a line tests against.'),
      sets: key(
        z
          .object({
            term: key(z.string(), 'The field that holds which term a line sets (Fee).'),
            value: key(z.string(), 'The field that holds its value (2).'),
          })
          .optional(),
        "The fields a line of terms fills: 'We charge a fee of 2%' sets Fee to 2.",
        "the lines are the module's terms, read by its scripts: fees, rates, days to pay.",
      ),
      judge: key(
        z.string().optional(),
        "The test's choice for a line no test of code can hold: Alpha judges it on each row from the row's own words.",
        'some lines will be judgements (a supplier we have had trouble with) rather than figures.',
      ),
      judged_by: key(
        z.string().optional(),
        "One of the kit's agents, by key, that judges its judged lines instead of Alpha.",
        "judging the lines needs that agent's own knowledge of the work.",
      ),
      words: key(z.string().optional(), "The field that shows the line's own words."),
      found: key(
        z.string().optional(),
        'The field the measuring script fills with what it last found of a line.',
        'the person should see, beside each line, what it caught last time.',
      ),
      leads: key(
        z.string().optional(),
        "The measured table's field an effect of the check leads with (the row it names first).",
      ),
      ranks: key(
        z
          .object({
            drops: key(
              z.string(),
              'The heading whose lines a row must meet: one it misses, it is out.',
            ),
            prefers: key(
              z.string(),
              'The heading whose lines count for a row, the most important first: a row that meets the first comes before one that does not, whatever the rest, and so on down.',
            ),
            open: key(
              z.record(z.string(), z.array(z.string()).min(1)),
              'The measured rows still to be decided, by choice field: { Status: [New] }. A change of the lines is shown on these before it is saved.',
            ),
            match: key(
              z.string(),
              "The measured table's choice field Alpha fills with how well a row fits: three choices, the best first (Strong match, Good match, Possible).",
            ),
            order: key(
              z.string(),
              "The measured table's number field Alpha fills so that rows sort by fit, the most fitting highest.",
            ),
          })
          .optional(),
        'Its lines say what the person is looking for among the measured rows, and Alpha ranks the rows by them. The table opens as that list, beside what it does to the rows, and a change shows its effect before it is saved. A script asks alpha.rows.fit(row) and counts nothing itself.',
        'the module picks the best of many rows (jobs, suppliers, leads, homes) by what the person wants.',
      ),
    })
    .refine((s) => !!s.sets !== !!(s.measures && s.field && s.test && s.value), {
      message:
        'A table written as text either measures a table (measures, field, test, value) or sets terms (sets).',
    }),
  {
    title: 'A table written as text',
    description:
      "A setup table the person writes as lines under the module's headings, each line read into one row, so the module's scripts read rows as before. Its lines either check another table's rows (measures, field, test, value) or set the module's terms (sets).",
    when: "the module decides on criteria the person should state in their own words: what needs approval, what counts as late, the fees it charges. Its lines show under Rules on the module's Setup.",
  },
)

// A tab on a table's rows (kit API 6, tabs on every row).
// A tab Alpha draws itself, from the row, where a page of the module's own could not do it: it shows
// a document as it is, and takes the person's own yes.
export const Drawn = part(
  z
    .object({
      as: key(
        z.enum(['brief', 'document', 'answers', 'thread']),
        "brief: what the row is about, to read before anything is done on it: the text fields named in beside, each under its name (a line that starts with ✓ is one that fits, with ! one to mind), then the whole of it, folded. document: the newest file of one kind on the row, its pages drawn whole, and a box to ask for a change of it. answers: the questions a form asks as one list, with what goes in each, the ones that wait for the person first, each marked as one of their defaults or new for this row, and the workflow's yes at the foot. thread: what was written about the row, newest first, what was sent, and the notes people keep on it beside them.",
      ),
      document: key(
        z.string().min(1).optional(),
        'For a document: which kind of document its rows take. For answers: the kind a question that takes a file is given, the one on the row and never another.',
      ),
      beside: key(
        z.array(z.string().min(1)).default([]),
        'Text fields of the row said above it; every “quoted” line of one is marked on the document.',
      ),
      change: key(
        z.string().min(1).optional(),
        "For a document: the row's button that makes it again from the person's words (a button with words), shown as a box on the tab.",
        'a workflow can make the document again as the person asks.',
      ),
      picks: key(
        z
          .object({
            table: key(z.string(), 'The setup table whose rows are the ones to start from.'),
            about: key(z.string().optional(), 'Its text field that says what each is good for.'),
            on: key(z.string(), 'The relation of the row to it: the one it was made from.'),
            button: key(
              z.string(),
              'The row’s button (with words) that makes the document from the one picked, whose name it is given.',
            ),
            keep: key(
              z.string().optional(),
              'The row’s button (with words) that keeps the document as it goes now as one to start from, under the name given.',
            ),
          })
          .optional(),
        'For a document: the ones to start from, shown as cards to pick from over it (a few resumes, a few letters).',
        'the person has more than one to start from, for different kinds of row.',
      ),
      whole: key(
        z
          .object({
            through: key(z.string(), 'The relation of the row to the one that holds it.'),
            field: key(z.string(), 'Its text field.'),
          })
          .optional(),
        'For a brief: the long text it sums up, on a row this one points at (a job’s posting).',
      ),
      rewrite: key(
        z.string().min(1).optional(),
        "For answers: the button (with words) of the part's rows that writes an answer again as the person asks. Its script returns the new answer as value; it goes in the box, theirs, with Undo.",
        'some answers are worth help: why this company, what they are proud of.',
      ),
      part: key(
        z.string().min(1).optional(),
        'For answers and a thread: the table whose rows are part of this one. For answers a row is a question, read by fills. For a thread a row is a message, read by says.',
      ),
      asks: key(
        z.array(z.string().min(1)).default([]),
        'For answers: the workflow steps that ask the person (asks) which are answered here, and so have no tab of their own in the module: the review whose yes is at the foot, and the one that asks the questions.',
      ),
      fills: key(
        z
          .object({
            question: key(z.string(), 'What the form asks: text.'),
            answer: key(z.string(), 'What goes in it: text.'),
            needed: key(
              z.string().optional(),
              'Whether the form needs it: a choice of Yes and No.',
            ),
            takes: key(
              z.string().optional(),
              'What the form takes there: a choice of Words, A number, A whole number, A date, One of its choices, A file and Kept on the site. An answer that does not fit is said on its row and holds back the yes; a file is the row’s own document and is not typed; one kept on the site (a profile’s work experience) is changed there.',
            ),
            rule: key(
              z.string().optional(),
              'What the form says an answer must be, as text: between 0 and 99, at most 300 characters. For one kept on the site, where to change it, ending in its address.',
            ),
            choices: key(z.string().optional(), 'The answers it offers, as text, one a line.'),
            new: key(
              z.record(z.string(), z.array(z.string()).min(1)).default({}),
              'The answers that are new for this row, by a choice field of the part: { From: [Written for this job] }. The rest are marked as defaults.',
            ),
          })
          .optional(),
        "For answers: the part's fields that say each thing of a question.",
      ),
      defaults: key(
        z
          .object({
            table: key(z.string(), 'The table that keeps them.'),
            question: key(z.string(), 'Its field for the question: text.'),
            answer: key(z.string(), 'Its field for the answer: text.'),
            same: key(
              z.string().optional(),
              'A text field of the part naming the default an answer was taken from, by its question.',
            ),
            sets: key(
              z.record(z.string(), z.string()).default({}),
              'What else a default the person saves holds: { From: You }.',
            ),
          })
          .optional(),
        'For answers: where the answers that are the same for every row are kept. Each answer gets Save as default, which writes it there as the person’s own.',
        'the person answers much the same on every form.',
      ),
      says: key(
        z
          .object({
            title: key(z.string(), 'What it is about: a subject.'),
            at: key(z.string(), 'When it came: a date.'),
            from: key(z.string().optional(), 'Who wrote it.'),
            words: key(z.string().optional(), 'What it says, in a sentence.'),
            kind: key(z.string().optional(), 'What kind it is: a choice, drawn in its colour.'),
            whole: key(z.string().optional(), 'All of it, folded under the rest.'),
            link: key(z.string().optional(), 'Where it is, to open.'),
          })
          .optional(),
        "For a thread: the part's fields that say each thing of a message.",
      ),
      over: key(
        z.record(z.string(), z.array(z.string()).min(1)).default({}),
        'For answers: the rows whose answers are no longer changed, by a choice field: { Stage: [Applied] }.',
        'what is on the tab has gone out, and is kept as it went.',
      ),
    })
    .refine((d) => d.as !== 'document' || !!d.document, {
      message: 'A document tab says which kind of document it shows.',
    })
    .refine((d) => d.as !== 'answers' || (!!d.part && !!d.fills), {
      message:
        'An answers tab says the table whose rows are its questions (part) and which of its fields say what (fills).',
    })
    .refine((d) => d.as !== 'thread' || (!!d.part && !!d.says), {
      message: 'A thread says the table whose rows are its messages, and their fields (says).',
    }),
  {
    title: 'A tab Alpha draws',
    description:
      "A tab with no page of the module's: Alpha draws it in its own look, and what the person presses on it is their own word, which no page can give for them.",
    when: 'the row has a document the person reads and wants changed, or the answers to a form they look over before it is sent.',
  },
)

export type Drawn = z.infer<typeof Drawn>

export const Tab = part(
  z
    .object({
      key: key(
        z.string().regex(/^[a-z][a-z0-9-]*$/, 'a tab key: small letters, digits and dashes'),
        'Its lasting name: small letters, digits and dashes.',
      ),
      title: key(z.string().min(1), 'What the tab says on the row: Report, Statement, Visits.'),
      table: key(
        z.string().min(1).optional(),
        "The module's own table whose rows it sits on, by name.",
      ),
      on: key(
        z
          .object({
            kit: key(z.string().min(1).optional(), 'The other kit, by name.'),
            module: key(z.string().min(1).optional(), 'The other module made here, by name.'),
            table: key(z.string().min(1), 'Its table, by name.'),
          })
          .refine((o) => !!o.kit !== !!o.module, {
            message: 'on names a kit or a module, one of them.',
          })
          .optional(),
        "Another module's table it sits on instead (one this module names in uses): shown only on the rows this module's own rows link to, through linked_by.",
        "the tab is this module's view of another module's rows: a Jobs module's Work done tab on each Customer.",
      ),
      group: key(
        z.string().min(1).optional(),
        "A heading the row's tabs are gathered under.",
        'a row carries several tabs that belong together.',
      ),
      page: key(
        z.string().min(1).optional(),
        'The page in pages/ that draws it, by its file name without .html.',
      ),
      draws: key(
        Drawn.optional(),
        'What Alpha draws on it itself, in place of a page: see A tab Alpha draws.',
        'it shows a document, or the answers a person looks over and approves.',
      ),
      maker: key(
        z.string().min(1).optional(),
        'Its maker: a script under scripts/, by its path there (statement/run.js; statement alone is that folder’s run.js), that makes what the tab shows for one row, kept with its date.',
        "the tab shows figures worked out or fetched for the row (a month's report), rather than the row's own fields as they are now.",
      ),
      when: key(
        z
          .object({
            field: key(z.string().min(1), 'A field of the row.'),
            is: key(
              z.union([z.string(), z.enum(['filled', 'empty'])]),
              'A value it holds, or filled, or empty.',
            ),
          })
          .optional(),
        'Which rows it shows on: those whose field holds a value, or is filled or empty. Left out, every row.',
        'the tab only means something on some rows (a Statement only on clients with an account).',
      ),
      linked_by: key(
        z
          .object({
            table: key(z.string().min(1), "This module's table that links to the other."),
            field: key(z.string().min(1), 'Its relation to the other table.'),
          })
          .optional(),
        "For a tab on another module's table: this module's relation that says which of those rows show it.",
      ),
      choosers: key(
        z
          .array(
            z.object({
              key: key(z.string().regex(/^[a-z][a-z0-9-]*$/), 'Its lasting name.'),
              label: key(z.string().min(1), 'What the person reads beside it: Month.'),
              kind: key(
                z.enum(['field', 'list']),
                "Where its options come from: a field's values (field), or a list of its own (list).",
              ),
              field: key(
                z
                  .string()
                  .regex(/^[^.]+\.[^.]+$/, 'a chooser’s field: Table.Field')
                  .optional(),
                'For a field chooser: Table.Field, whose values on the rows that link to this row are its options, newest first.',
              ),
              options: key(
                z.array(z.string().min(1)).optional(),
                'For a list chooser: its options.',
              ),
            }),
          )
          .default([]),
        'What the person picks to make it for (a month): each pick made and kept on its own. A chooser needs a maker.',
        'the same tab is made for several periods or cases of one row (each month, each project).',
      ),
      relies_on: key(
        z
          .object({
            fields: key(
              z
                .array(z.string().regex(/^[^.]+\.[^.]+$/, 'a field it relies on: Table.field'))
                .default([]),
              'Fields it reads, as Table.field (by key or name).',
            ),
            connections: key(
              z.array(z.string().min(1)).default([]),
              'The connectors its maker reads through.',
            ),
            components: key(
              z.array(z.string().regex(/^[a-z][a-z0-9-]*$/)).default([]),
              'The components its page draws.',
            ),
          })
          .optional(),
        'What it relies on, checked at install, update and every start (Alpha also counts every field its results were made from): when one is gone, the tab keeps its last result, says what is gone, makes nothing new, and a card waits on Home until it is back.',
        "the tab reads another module's fields or a connection, which can go away without this module changing.",
      ),
    })
    .refine((t) => !!t.page !== !!t.draws && !(t.draws && (t.maker || t.on)), {
      message:
        'A tab has a page that draws it, or says what Alpha draws (draws) on a table of its own module, with no maker.',
    })
    .refine((t) => !!t.table !== !!t.on, {
      message: 'A tab sits on one of the module’s tables (table) or another module’s (on).',
    })
    .refine((t) => !t.on || !!t.linked_by, {
      message:
        'A tab on another module’s table says which of this module’s fields links to it (linked_by).',
    }),
  {
    title: 'A tab',
    description:
      "A page drawn on each row of a table, beside the row's own fields: from the row and what links to it, or from what its maker made for the row, which the person can edit in place and save as a version.",
    when: 'each row needs something its fields cannot show: a report, a statement, a summary of what links to it. For the whole table at once, a page instead; to scan and sort rows, a list.',
  },
)

const sides = (what: string) => key(z.string().optional(), `The field holding ${what}.`)

export const PersonRows = part(
  z.object({
    each: key(z.literal('person'), 'Each row is a person.'),
    name: key(
      z.string().optional(),
      'The field holding their name; left out, their name comes from wherever else they are known.',
    ),
    emails: sides('their email addresses'),
    phones: sides('their phone numbers'),
    profile: sides('their profile on the web'),
    company: sides('where they work'),
    title: sides('their job title'),
    you: key(
      z
        .object({
          field: key(z.string(), 'The field.'),
          is: key(z.string(), 'The value that marks the person themselves.'),
        })
        .optional(),
      "Which row is the person's own card: its field holds this value.",
    ),
  }),
  {
    title: 'Rows that are people',
    description:
      "How a table whose every row is a person (a contact card, a connection) names them, by its fields' names, so they join People.",
    when: 'the table is a list of people the firm knows.',
  },
)

export const ExchangeRows = part(
  z.object({
    each: key(z.literal('exchange'), 'Each row is an exchange with people.'),
    channel: key(z.string(), 'What kind: mail, meeting.'),
    at: key(z.string(), 'The field holding when it happened.'),
    from: key(z.string().optional(), 'The field holding who wrote it.'),
    to: key(z.array(z.string()).optional(), 'The fields holding whom it went to.'),
    with: key(
      z.array(z.string()).optional(),
      "The fields holding everyone at it: a meeting's attendees.",
    ),
    sent: key(
      z
        .object({
          field: key(z.string(), 'The field.'),
          is: key(z.string(), 'The value that marks one the person sent.'),
        })
        .optional(),
      "Which rows are the person's own: its field holds this value.",
    ),
    by: key(z.string().optional(), "The field holding who started it: a meeting's organiser."),
    about: key(z.string().optional(), 'The field holding what it was about: a subject, a title.'),
    you: key(z.string().optional(), "The field holding the person's own address in it."),
  }),
  {
    title: 'Rows that are exchanges',
    description:
      "How a table whose every row is an exchange with people (a message, a meeting) names them, by its fields' names; its fields hold addresses as a message writes them: Name <address>.",
    when: "the table is mail, meetings or calls with people, so each person's page shows them.",
  },
)

export const Move = part(
  z.object({
    name: key(z.string().min(1).max(40), 'What the line in its menu says: Remove from shortlist.'),
    sets: key(
      z.record(z.string(), z.string()),
      'The values it leaves on the row, by choice field: { Status: Not for me }.',
    ),
    when: key(
      z.record(z.string(), z.array(z.string()).min(1)).optional(),
      'The rows it is offered on: those whose field holds one of these choices; left out, every row.',
      'it only makes sense on some rows (Remove from shortlist on one that is Shortlisted).',
    ),
    why: key(
      z
        .object({
          lines: key(z.string(), 'The table of lines that ranks the rows (its text: ranks).'),
          reasons: key(
            z.array(z.string().min(1).max(40)).min(1).max(5),
            'The reasons offered to press, in their words: Pays too little. Their own words are always taken.',
          ),
        })
        .optional(),
      'Asks why as it is pressed, and turns the answer into a line of that table, shown with what it would change before it is saved.',
      'the move says a row was a wrong pick (Not for me), so the next ones can be better.',
    ),
  }),
  {
    title: "A row's move",
    description:
      "A change the person makes to a row in one press, from its right-click, its ⋮ and its panel: the values are theirs, at once, with Undo. Unlike a row's button, no workflow runs; one that starts on the state it leaves does.",
    when: 'the person says the same thing of a row again and again (Add to shortlist, Skip), and opening the row to pick a value is a step too many.',
  },
)

export const Table = part(
  z.object({
    name: key(z.string(), 'What the person calls it: plural, as the rail says it (Invoices).'),
    about: key(
      z.string().optional(),
      'One sentence on what a row of it is. Read by the model before it queries the table.',
    ),
    setup: key(
      z.boolean().optional(),
      "What the module's workflows read (its sources, goals, rules), shown under Setup rather than as a tab of the module.",
      'the rows configure the work rather than being the work: the suppliers to watch, the targets, the lines it checks.',
    ),
    tab: key(
      z.boolean().optional(),
      "A part or a setup table kept as a tab of the module too, every row of it; the person's choice stands.",
      'the person will want to scan those rows on their own as well.',
    ),
    added_on: key(
      z.string().min(1).optional(),
      'The word the person answers on a card (Add) before Alpha adds a row: never written on a hunch.',
      'a row should be looked at and shown to the person before it exists (a new source to read).',
    ),
    fields: key(z.array(Field), 'Its fields: see A field.'),
    documents: key(
      z.array(z.string().min(1)).optional(),
      "The kinds of document its rows take, filed on a row (a deal's teaser, CIM, NDA).",
      'rows carry documents the person or a script files on them, and it matters which kind each is.',
    ),
    opens: key(
      z.enum(['beside', 'page']).optional(),
      'Where a row opens on a click: beside the table (left out), or page, its own page, on the first of its tabs.',
      'the work on a row is done on its tabs, and the table is the way to it.',
    ),
    head: key(
      z.array(z.string().min(1)).optional(),
      "The fields said in a line under a row's name on its own page, in order: where it stands, then what is looked at most.",
      'its rows open as their own page, and a few values should show whichever tab is open.',
    ),
    moves: key(
      z.array(Move).optional(),
      "Changes of a row in one press: see A row's move.",
      'the person moves rows on by hand, the same few ways each time.',
    ),
    flow: key(
      z
        .object({
          steps: key(
            z.array(z.string().min(1)).min(1),
            'The tabs that are its steps, by key, in order. Sending it is the last step, drawn by Alpha, where a tab of answers has a yes.',
          ),
          while: key(
            z.record(z.string(), z.array(z.string()).min(1)),
            'The rows it is for, by choice field: { Stage: [Questions, Review] }. Any other row shows its tabs.',
          ),
          no: key(
            z.string().optional(),
            'The move offered on the first step, for a row they will not go on with: Skip.',
          ),
        })
        .optional(),
      'A row’s own page as a flow of steps, one at a time, with Next and Back, in place of its tabs, while the work on it is the person’s to go through.',
      'they go through a row the same way every time: read what it is, settle its document, answer, send.',
    ),
    yours: key(
      z.record(z.string(), z.array(z.string()).min(1)).optional(),
      'The rows that wait for the person, by choice field, in the order they are gone through: { Stage: [Questions, Review] }. A row’s own page then goes from one of them to the next.',
      'the person works down the rows that wait for them.',
    ),
    text: key(
      TextSpec.optional(),
      'A setup table written as text: see A table written as text.',
      'the person should state its rows as lines in their own words.',
    ),
    people: key(
      z.union([PersonRows, ExchangeRows]).optional(),
      'How its rows name people: see Rows that are people, and Rows that are exchanges.',
      'its rows are people, or exchanges with people, that People should gather.',
    ),
    view: key(
      z
        .looseObject({
          kind: key(z.enum(VIEW_KINDS), 'Its layout: see The layouts, under A list.'),
        })
        .optional(),
      'How All first opens, until a person picks a layout of their own; a saved list opens in its own (its kind): a layout (kind) and the keys only it reads (by, until, group, measure; see A list).',
      'its rows are best seen one way first: a board by stage, a calendar by date, a map.',
    ),
    views: key(
      z
        .array(
          z.looseObject({
            name: key(z.string(), 'What the list is called.'),
            kind: key(z.enum(VIEW_KINDS).optional(), 'Its layout.'),
            default: key(z.boolean().optional(), 'The table opens on it.'),
            about: key(z.string().optional(), 'The question the list answers.'),
          }),
        )
        .default([]),
      'Saved lists by field name: each a name, whether the table opens on it, the question it answers, then the keys of A list.',
      'people will ask the same question of the table again and again (Overdue, This week, Mine).',
    ),
  }),
  {
    title: 'A table',
    description:
      'Rows of one kind of thing the module keeps, with their fields: a real table in the world, each value with where it came from.',
    when: 'the module keeps many of one kind of thing (jobs, invoices, suppliers). One kind of thing is one table, never a table per month or per person; a list of the same table answers that.',
  },
)

export const Use = part(
  z
    .object({
      kit: key(z.string().min(1).optional(), 'Another kit, by name.'),
      module: key(
        z.string().min(1).optional(),
        'Another module made in this Alpha, by name (a kit never names one).',
      ),
      connector: key(z.string().min(1).optional(), 'A connector, by name (quickbooks).'),
      min: key(z.string().optional(), "The kit's version it needs at least."),
      tables: key(
        z.array(z.string()).default([]),
        'The tables of that kit or module it reads, relates to or runs on, by name.',
      ),
    })
    .refine((u) => [u.kit, u.module, u.connector].filter(Boolean).length === 1, {
      message: 'A use names a kit, a module or a connector, one of them.',
    }),
  {
    title: 'A source',
    description:
      "Another kit's or module's tables the module's fields relate to, its scripts read or its workflows run on, or a connector its scripts read through (connections.list and connections.read). It reads nothing else of theirs, and a change that deletes or renames what it reads is put on a card first (rule M9).",
    when: "the module's work reads rows another module keeps (Jobs reading Customers), or a system the firm already runs (QuickBooks).",
  },
)

export const Story = part(
  z.object({
    title: key(
      z.string().min(1).max(60),
      'What it tells, in a line: What happens to an application.',
    ),
    steps: key(
      z
        .array(
          z.object({
            name: key(
              z.string().min(1).max(60),
              'What happens, or what the person does, in a few plain words: Gets it ready; Check it and approve.',
            ),
            you: key(
              z.boolean().default(false),
              'The person does this one; left out, Alpha does. Theirs stand out.',
            ),
            when: key(
              z.string().max(90).optional(),
              'When, in a few light words after who does it: always; every 2 hours; only if a form asks something new.',
            ),
            says: key(
              z.string().max(240).optional(),
              'What it does, in a sentence or two, shown once the step is opened.',
            ),
            does: key(
              z.array(z.string().min(1)).default([]),
              'The workflows that do it, by name, for whether it is on, when it last ran and what stopped; where one workflow does several of these, its step too, Find jobs: Filter, so the one at work is lit.',
            ),
            change: key(
              z.array(z.string().min(1)).default([]),
              'The tables of the module the person changes it by: their resumes, their rules.',
            ),
            now: key(
              z
                .object({
                  table: key(z.string(), 'The table its rows are in.'),
                  where: key(
                    z.record(z.string(), z.array(z.string()).min(1)),
                    'The rows at this step, by choice field: { Stage: [Review] }.',
                  ),
                  says: key(
                    z.string().max(40).default('{n} now'),
                    'How their number is said, {n} in it: {n} waiting.',
                  ),
                })
                .optional(),
              'How many rows are at it now.',
            ),
          }),
        )
        .min(1)
        .max(9),
      'Its steps in order, seven at the most where that says it: a step is what a person would call one, not a step of a workflow.',
    ),
  }),
  {
    title: 'What happens',
    description:
      "The story of a module's work, as its Setup shows it first: from what starts it to where it ends, who does each step, and how many rows are there now. The workflows themselves are one press away. Left out, Alpha tells it from the workflows as they are written.",
    when: 'a module has workflows. Say it from the side of the row they follow (an application, an invoice): never a button, a tidying or a check nobody would miss.',
  },
)

export const Manifest = part(
  z.object({
    name: key(
      z.string().min(1),
      "The kit's lasting name, by which updates and other kits find it.",
    ),
    version: key(z.string().min(1), 'Its version, as 1.2.3: an update installs only a newer one.'),
    api: key(
      z.number().int().positive().optional(),
      'The kit API it was written for; this core says which it serves.',
    ),
    uses: key(
      z.array(Use).default([]),
      'What it reads through: see A source.',
      "the module's work reads rows another module keeps, or a system the firm already runs.",
    ),
    maintainer: key(
      z
        .object({
          name: key(z.string().min(1), 'Who keeps it.'),
          address: key(z.string().email(), 'Where changes the firm makes are reported.'),
        })
        .optional(),
      "Whose kit it is to keep; left out, the firm's own.",
      "someone outside the firm keeps the kit and should hear of the firm's changes to it.",
    ),
    managed: key(
      z.boolean().optional(),
      "Changed only by a newer pack signed by Kenil's key (rule M1); counts only from a signed pack.",
      'the firm relies on it working exactly as shipped and should not change it.',
    ),
    core: key(
      z.boolean().optional(),
      "Alpha's own kit: installed and kept up to date by the core, never uninstalled; its workflows can still be paused.",
      "it is Alpha's own kit, shipped in core/kits/.",
    ),
    people: key(
      z.boolean().optional(),
      'The module People and Organizations live in, as its tabs.',
      "it is the one kit that is the firm's People.",
    ),
    hidden: key(
      z.boolean().optional(),
      'Kept off the rail for everyone; it opens from its link and from search (⌘K).',
      'the module only serves others (a list another module reads) and nobody works in it directly.',
    ),
    story: key(
      Story.optional(),
      'What happens in it, step by step, as its Setup tells it: see What happens.',
      'it has workflows: the person should follow what happens without reading each one.',
    ),
    title: key(
      z.string().min(1).optional(),
      "The module's name as the person sees it, when it differs from the kit's lasting name.",
      "the name the firm reads should not be the kit's key.",
    ),
    history: key(
      z
        .object({
          renamed: key(
            z
              .array(
                z.object({
                  from: key(z.string(), "The field's key before."),
                  to: key(z.string(), 'Its name now.'),
                  in: key(z.string(), 'The version that renamed it.'),
                  table: key(z.string().optional(), "Its table; left out, any of the kit's."),
                }),
              )
              .default([]),
            'Fields renamed, so an update renames in place and keeps their rows.',
          ),
          removed: key(
            z
              .array(
                z.object({
                  key: key(z.string(), "The field's key."),
                  in: key(z.string(), 'The version that stopped using it.'),
                  table: key(z.string().optional(), 'Its table.'),
                }),
              )
              .default([]),
            'Fields the kit no longer uses: hidden on update, their rows kept.',
          ),
          lists: key(
            z
              .array(
                z.object({
                  from: key(z.string(), "The list's name before."),
                  to: key(z.string(), 'Its name now.'),
                  in: key(z.string(), 'The version that renamed it.'),
                  table: key(z.string(), 'Its table.'),
                }),
              )
              .default([]),
            'Lists (views) renamed or replaced by another, so an update keeps each in the place the person gave it among the lists.',
          ),
        })
        .optional(),
      'What changed between versions, so an update renames in place and leaves a removal removed.',
      'a newer version renames or stops using a field.',
    ),
    description: key(z.string().optional(), 'One line on the kit, for the kit directory.'),
    business_case: key(
      z
        .object({
          for: key(z.string().min(1), 'Who it is for.'),
          keeps: key(z.string().min(1), 'What it keeps track of.'),
          decides: key(z.string().min(1), 'The decisions it serves.'),
        })
        .optional(),
      'What the module is for: who it is for, what it keeps track of, and the decisions it serves. Read by Alpha before anything in it, shown at the top of Setup.',
      "always: Alpha writes one before a module's first table.",
    ),
    within: key(
      z.string().min(1).optional(),
      'The module it sits inside, by name, in the rail.',
      'it is one part of a larger piece of work the firm keeps as one module.',
    ),
    tables: key(z.array(Table).default([]), 'Its tables: see A table.'),
    network: key(
      z.array(z.string()).default([]),
      'The sites its scripts may read with no card, by host (example.com covers its subdomains).',
      'its scripts read known sites: a supplier portal, a public register.',
    ),
    tabs: key(
      z.array(Tab).default([]),
      "Tabs on its tables' rows (kit API 6): see A tab. Listed here, beside the tables, which the core writes back on every change.",
      'a row needs a page of its own beside its fields.',
    ),
  }),
  {
    title: 'module.yaml',
    description:
      "A module's heart: its name and version, what it is for, its tables, its tabs, the sites its scripts read and what it reads of other modules. A kit is a module with no person's rows; a module made in Alpha has one too, written by the core.",
    when: 'always: a module is a folder with module.yaml in it.',
  },
)

// A line of setup.yaml.
export const SetupRow = part(
  z.object({
    key: key(z.string(), 'Its lasting name, by which an update finds it.'),
    values: key(
      z.record(z.string(), z.unknown()).default({}),
      "Its values by field name; for a line, the kit's own reading of it (the measured field, the test and the value).",
    ),
    assumed: key(
      z.record(z.string(), z.string()).optional(),
      'The values the kit only assumes, each with what the assumption rests on, so they show as assumed until the person says.',
      "a value is a fair guess for most firms but not known for this one (a thesis's financing).",
    ),
    line: key(z.string().min(1).optional(), "In a table written as text: the line's own words."),
    under: key(z.string().min(1).optional(), 'The heading the line sits under.'),
    suggested: key(
      z.boolean().optional(),
      'A line the kit only suggests, shown for the person to keep or drop.',
      "the line suits many firms but should be the person's choice.",
    ),
    off: key(
      z.boolean().optional(),
      "Starts switched off on its row, so a workflow that reads its table row by row passes it by until the person switches it on. Only a new row starts off: an update never changes a row's switch.",
      'the firm follows a source that should not be read yet: one that turns readers away, one waiting on its own search.',
    ),
  }),
  {
    title: 'A setup row',
    description:
      "A row the kit ships in one of its setup tables (setup.yaml, by table name): its values, or in a table written as text, a line with the kit's reading of it. A line with no reading is judged by Alpha, or waits to be read. On an update, a line the firm never changed takes the kit's new words; one it changed stays, the kit's new wording offered beside it.",
    when: 'the module needs rows to start from: the sources it reads, the targets it measures, the checks it makes.',
  },
)

export const Setup = z.record(z.string(), z.array(SetupRow))

export type KitManifest = z.infer<typeof Manifest>
export type KitTab = z.infer<typeof Tab>
export type TextSpec = z.infer<typeof TextSpec>
export type Story = z.infer<typeof Story>
