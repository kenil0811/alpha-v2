// The desk's other hands: ask (a card), rule (a boundary on its Save card, or a How to work line),
// connect, look (a page, a module, a row) and keep (a file in a module); the run tool is run.ts.

import { TOPIC_NAMES, TOPICS } from '@alpha/kit-sdk'
import { z } from 'zod'
import { config, guideTopic } from '../../config.ts'
import { FILING, type Filing } from '../../files/intake.ts'
import { keepAgent, keepAgentFile } from '../../modules/agents.ts'
import { automations } from '../../modules/automations.ts'
import { afterBuildAnswer } from '../../modules/build-brief.ts'
import { draftManifest } from '../../modules/build-draft.ts'
import { draftOf, refuseBeforeBrief } from '../../modules/builds.ts'
import { lookAtDraft } from '../../modules/draft-look.ts'
import { DRAFT } from '../../modules/drafts.ts'
import { keep } from '../../modules/keep.ts'
import { choosersFor, tabDef } from '../../modules/tabs.ts'
import { automationTried } from '../../modules/tried.ts'
import { isTurnOn, turnItOn } from '../../modules/turn-on.ts'
import { pagesOf, previewRow, printPage } from '../../pages/pages.ts'
import { CHIEF, CHIEF_CARD } from '../../world/agents/index.ts'
import { ANSWER_AS, ASKED, UNSURE } from '../../world/cards.ts'
import { keepLine } from '../../world/how-to-work.ts'
import { Refused } from '../../world/kinds.ts'
import { DOES, type RuleSpec, SAVE_ANSWERS, SAVE_RULE, SIDES } from '../../world/rules.ts'
import type { Table } from '../../world/shape/index.ts'
import { currentOf } from '../../world/tabs/results.ts'
import { tabsOn } from '../../world/tabs/store.ts'
import { keepFromCard, TEXT_LINE } from '../../world/text.ts'
import type { ToolEntry } from '../registry.ts'
import type { Tooling } from './common.ts'
import { guard, guardAsync, ok, TASKS, tableOf, tool } from './common.ts'
import { DOORS } from './doors.ts'
import { CHANGE_ANSWERS, CHANGE_MEMORY, changeFromCard } from './memory.ts'
import { proposeLine } from './rules-text.ts'

export function deskTools(t: Tooling): ToolEntry[] {
  const { world, here, hands, connectors, ctx } = t
  return [
    tool(
      'ask',
      'Put a question to the person as a card in their window: question is one short line, and what it rests on (a preview, the rows it would add, their figures) goes in detail, in Markdown with lists, shown under it; options when there are a few clear ones. answer_as: one (the default: one option, or their own words), several (they tick every option that fits), number, date or text (a short answer typed in). Every question but a plain yes or no offers Not sure, you decide: on that answer, choose what you would recommend and say what you chose. When you have a view, recommend (one of the options) and why (one line); the card leads with it. A decision the person makes (approve a spend, pick a supplier) goes as decision: what (the thing to do), amount (with its currency, when there is money), owner (who does it, a person in this Alpha by name) and by (YYYY-MM-DD); it is answered Yes or No, and their Yes gives the owner the task, due that day. Or, when the person has just answered a waiting card in their own words, answer that card for them: answer_card, choice (one of its options) and words (theirs, quoted from their message).',
      {
        question: z.string().optional(),
        detail: z.string().optional(),
        options: z.array(z.string()).optional(),
        recommend: z.string().optional(),
        why: z.string().optional(),
        decision: z
          .object({
            what: z.string(),
            amount: z.string().optional(),
            owner: z.string(),
            by: z.string(),
          })
          .optional(),
        answer_as: z.enum(ANSWER_AS).optional(),
        answer_card: z.string().optional(),
        choice: z.string().optional(),
        words: z.string().optional(),
      },
      async (a) =>
        guardAsync(async () => {
          const here_ = here.current
          if (a.answer_card) {
            // A wall: only the desk, in its turn on the person's message, with their words in it.
            if (here.fromSubagent || !here_.said || !here_.message)
              throw new Refused(
                'A card is answered only on the person’s own message, in the turn on it.',
              )
            const words = (a.words ?? '').trim()
            const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ')
            if (words.length < 2 || !norm(here_.message).includes(norm(words)))
              throw new Refused('Those words are not in the person’s message.')
            const card = world.cards.get(a.answer_card)
            if (card?.state !== 'waiting') throw new Refused('That card is not waiting.')
            const choice = a.choice ?? ''
            if (card.options.length && !card.options.includes(choice))
              throw new Refused(`The choices on that card are ${card.options.join(', ')}.`)
            // an automation's draft is sent or held, a file from the mail filed or declined, as drafted
            const no = choice === card.options[1]
            if (card.call?.tool === DRAFT && hands?.drafts) {
              const done = no
                ? hands.drafts.hold(card.id, 'Something else', words, here_.user)
                : await hands.drafts.send(card.id, null, here_.user)
              return ok(`The card is answered: ${done.state}.`)
            }
            if (card.call?.tool === FILING && hands?.intake) {
              const f = card.call.input as Filing
              const done = no
                ? hands.intake.decline(card.id, words, here_.user)
                : hands.intake.file(card.id, { row: f.row, kind: f.kind }, here_.user)
              return ok(`The card is answered: ${done.state}.`)
            }
            if (card.call?.tool === TEXT_LINE && choice === 'Keep')
              keepFromCard(world, card, {
                actor: { kind: 'person', id: here_.user.id },
                user: here_.user.id,
              })
            if (card.call?.tool === SAVE_RULE && choice === SAVE_ANSWERS.yes)
              world.rules.save(card.call.input as RuleSpec, {
                actor: { kind: 'person', id: here_.user.id },
                user: here_.user.id,
                card: card.id,
              })
            if (card.call?.tool === CHANGE_MEMORY && choice === CHANGE_ANSWERS.yes)
              changeFromCard(world, card, here_.user.id)
            const done = world.cards.answer(card.id, choice, { kind: 'person', id: here_.user.id })
            // a build's brief or Ready: Build it makes its steps, Turn it on switches on what it kept
            const more = afterBuildAnswer(world, done, here_.user.id)
            // Turn it on puts a draft in, then runs what it switched on once, on the real rows
            // (turn-on.ts)
            const ran = isTurnOn(done)
              ? await turnItOn(world, hands?.runner ?? null, done, here_.user.id, connectors)
              : ''
            return ok([`The card is answered: ${done.state}.`, more, ran].filter(Boolean).join(' '))
          }
          if (!a.question?.trim()) throw new Refused('A question is needed.')
          // a wall: the question is read at a glance; the rest is the card's detail
          const most = config.limits().question_characters
          if (a.question.trim().length > most)
            throw new Refused(
              `The question is too long for a card (${a.question.trim().length} characters; ${most} at most): ask in one short line, and put what it rests on (the preview, the rows, their figures) in detail, as Markdown with a list.`,
            )
          // a decision's owner is someone who signs in here, by name (rules C2)
          const owner = a.decision
            ? world
                .users()
                .find((u) => u.name.trim().toLowerCase() === a.decision?.owner.trim().toLowerCase())
            : undefined
          if (a.decision && !owner)
            throw new Refused(
              `There is no one called ${a.decision.owner} in this Alpha: a decision's owner is someone who signs in here (${world
                .users()
                .map((u) => u.name)
                .join(', ')}).`,
            )
          // how it is answered: one of its options (or their own words), several, a number, a date
          // or a few words; any but a plain yes or no, or a decision, may be Not sure, you decide
          const as = a.answer_as ?? 'one'
          if (as === 'several' && (a.options?.length ?? 0) < 2)
            throw new Refused('Give the options to pick several from.')
          const given = as === 'one' || as === 'several' ? (a.options ?? []) : []
          const plain =
            a.decision || (given.length === 2 && given[0] === 'Yes' && given[1] === 'No')
          const card = world.cards.open({
            kind: 'question',
            words: a.question.trim(),
            detail: a.detail?.trim() || null,
            options: a.decision ? ['Yes', 'No'] : plain ? given : [...given, UNSURE],
            call: plain ? null : { tool: ASKED, input: { as, question: a.question.trim() } },
            recommends: a.recommend?.trim() || null,
            why: a.why?.trim() || null,
            decision:
              a.decision && owner
                ? {
                    what: a.decision.what.trim(),
                    amount: a.decision.amount?.trim() || null,
                    owner: owner.id,
                    by: a.decision.by.trim(),
                  }
                : null,
            actor: t.ctx().actor,
            user: here_.user.id,
            turn: here_.turn,
          })
          return ok(`Asked on a card (${card.id}); the answer comes as a message.`)
        }),
      { alwaysLoad: true },
    ),
    tool(
      'rule',
      [
        'What the person says from now on, filed by its kind. kind boundary (the default): what Alpha may or may not do (“never email anyone outside the firm”, “in Leads, never change Interest on its own”, “ask me before closing a month”, “Watson may send follow-ups”), as code will hold it on every call; or one you noticed they keep to without saying it; anything about sending, changing, removing, reading, opening a site or signing in is a boundary. kind how_to_work: how they want things done (a tone, a format, a habit: “write dates as 3 Dec”, “key insights are three bullets”), kept at once in their words, which you then follow; for_me for this person’s own, module for one module’s, agent for one agent’s own (what the firm wants of a kit’s agent, whose instructions are its kit’s), none for everyone.',
        'After it, say in one line what it became and where it is kept (Settings › Boundaries, or the module’s Setup).',
        'For a boundary, side: never (refused before it runs), ask (a card asks the person first, even where nothing else would; never for a plain read) or may (no card where one would ask). does: what Alpha does that it covers (read, change, remove, send, reach a site, sign_in, export: a file made for a person from their conversation). Then only what narrows it: through (tools or connectors: gmail, gmail.send, change); for a send, to_inside (domains: the addresses at them, as in “anyone at example.com”), to_outside (domains: every address not at them, as in “anyone outside the firm”) or to (whole addresses); sites (hosts) for reach; tables (by name); fields (by name: a change that writes one of them; with tables or module when a name is in more than one table); on_its_own: true for only what Alpha does by itself, in an automation’s run or the task it woke, never what the person asks in their chat.',
        'Where it holds, each one narrowing it: module (that module, and what is about its rows wherever it is asked from), agent (that agent, by name), for_me (only on calls made for this person: their chat, their routines, the tasks they gave), automation (that automation, by name); none: everyone. words: the person’s own words asking for it. replaces: one already listed under Boundaries that this changes, in its words there (what went without asking now asks first, or the other way; or it covers more or less): change that one, never add a second about the same thing. That is also how what they said Always to is taken back.',
        'It opens a card showing the boundary in code’s own words, for the person to Save: only their Save makes it hold. With noticed (the journal line ids it comes from) it is kept as noticed instead, never approved, for them to approve or dismiss in Settings › Boundaries.',
        'kind module_rule: a rule of a module about its rows (“a bid fits only when its region is Ohio or Texas”, “deals over $1M don’t fit”), a line of one of its rules written as text: module, table (when it has more than one), under (one of its headings), words (the line, short and in the person’s terms) and replaces (a line’s key, to change it). It opens a card showing how the line reads and its effect on the rows; only the person’s Keep keeps it. A boundary never names a row’s values: that is a module_rule. Words that say none of these (be polite to brokers) are not a rule: say so, and offer the module’s notes.',
      ].join('\n'),
      {
        kind: z.enum(['boundary', 'how_to_work', 'module_rule']).optional(),
        table: z.string().optional(),
        under: z.string().optional(),
        side: z.enum(SIDES).optional(),
        does: z.array(z.enum(DOES)).optional(),
        through: z.array(z.string()).optional(),
        to_outside: z.array(z.string()).optional(),
        to_inside: z.array(z.string()).optional(),
        to: z.array(z.string()).optional(),
        sites: z.array(z.string()).optional(),
        tables: z.array(z.string()).optional(),
        fields: z.array(z.string()).optional(),
        on_its_own: z.boolean().optional(),
        module: z.string().optional(),
        agent: z.string().optional(),
        for_me: z.boolean().optional(),
        automation: z.string().optional(),
        words: z.string().optional(),
        noticed: z.array(z.number().int()).optional(),
        replaces: z.string().optional(),
      },
      async (a) =>
        guardAsync(async () => {
          const module = a.module ? world.shape.module(a.module) : undefined
          if (a.module && !module) throw new Refused(`There is no module called ${a.module}.`)
          if (a.kind === 'module_rule') return ok(await proposeLine(t, module, a))
          if (a.kind === 'how_to_work') {
            const words = a.words?.trim()
            if (!words) throw new Refused('A How to work line needs its words.')
            const agent = a.agent ? agentByName(world, a.agent) : null
            const place =
              agent && agent !== CHIEF
                ? { agent }
                : module
                  ? { module: module.id }
                  : { user: a.for_me ? here.current.user.id : null }
            world.how.keep(words, place, ctx())
            const where =
              'agent' in place
                ? `as ${a.agent}'s own, under its instructions on its page`
                : module
                  ? `in ${module.name}, on its Setup`
                  : a.for_me
                    ? 'for this person, in Settings › Boundaries'
                    : 'for everyone, in Settings › Boundaries'
            return ok(`Kept as How to work ${where}: “${words}”. Follow it from now on.`)
          }
          if (!a.side || !a.does?.length)
            throw new Refused('A boundary needs its side (never, ask or may) and what it does.')
          const agent = a.agent ? agentByName(world, a.agent) : null
          const automation = a.automation ? automationByName(world, a.automation, module?.id) : null
          const tables = (a.tables ?? []).map((x) => tableOf(world, x))
          const spec = world.rules.check({
            side: a.side,
            module: module?.id ?? null,
            agent,
            user: a.for_me ? here.current.user.id : null,
            automation,
            covers: {
              does: a.does,
              ...(a.through ? { through: a.through } : {}),
              ...(a.to_outside || a.to_inside || a.to
                ? {
                    to: {
                      ...(a.to_outside ? { outside: a.to_outside } : {}),
                      ...(a.to_inside ? { inside: a.to_inside } : {}),
                      ...(a.to ? { addresses: a.to } : {}),
                    },
                  }
                : {}),
              ...(a.sites ? { sites: a.sites } : {}),
              ...(tables.length ? { tables: tables.map((t) => t.id) } : {}),
              ...(a.fields?.length
                ? { fields: a.fields.map((f) => fieldByName(world, f, tables, module?.id)) }
                : {}),
              ...(a.on_its_own ? { onItsOwn: true } : {}),
            },
            said: a.words?.trim() || null,
          } satisfies RuleSpec)
          // one that is there already, named or about the same thing, is changed, never doubled
          const replaces = a.noticed?.length ? undefined : world.rules.changes(spec, a.replaces)
          if (a.replaces && !replaces) throw new Refused('The boundary it rewrites is not there.')
          if (replaces && world.rules.describe(spec) === world.rules.describe(replaces))
            throw new Refused(`That boundary holds already: “${world.rules.describe(spec)}”`)
          const saving: RuleSpec = replaces ? { ...spec, replaces: replaces.id } : spec
          if (a.noticed?.length) {
            const r = world.rules.infer(spec, a.noticed, ctx())
            return ok(
              `Kept as noticed: ${r.words} It shows in Settings › Boundaries for the person to approve or dismiss; it never acts alone on a send, a removal of theirs or a sign-in.`,
            )
          }
          const words = world.rules.describe(spec)
          // one boundary waits on its Save at a time in a turn: a newer one replaces the one before
          for (const c of world.cards.waiting())
            if (c.call?.tool === SAVE_RULE && c.turn && c.turn === here.current.turn)
              world.cards.withdraw(c.id, t.ctx().actor, 'A newer wording replaces it.')
          const card = world.cards.open({
            kind: 'question',
            words: replaces
              ? `Save this boundary in place of “${replaces.covers.always ? replaces.words : world.rules.describe(replaces)}”? ${words}`
              : `Save this boundary? ${words}`,
            options: [SAVE_ANSWERS.yes, SAVE_ANSWERS.no],
            call: { tool: SAVE_RULE, input: saving },
            actor: t.ctx().actor,
            user: here.current.user.id,
            turn: here.current.turn,
            module: spec.module,
          })
          return ok(
            `Asked on a card (${card.id}) to save: ${words} Only their Save makes it hold; the answer comes as a message.`,
          )
        }),
      { alwaysLoad: true },
    ),
    tool(
      'connect',
      `Open the sign-in for one of the person's accounts or folders, when they want it connected: ${(connectors?.known() ?? []).map((k) => `${k.manifest.name} (${k.manifest.title})`).join(', ') || 'none is loaded in this core'}. They sign in themselves in their window; Alpha never sees or types a password.`,
      { connector: z.string() },
      async ({ connector }) =>
        guard(() => {
          if (!connectors) throw new Refused('Connectors are not set up in this core.')
          const c = connectors.connector(connector)
          return ok(
            `The sign-in for ${c.manifest.title} is open in the person's window, under Settings › Connections. They type their own details there.`,
          )
        }),
    ),
    tool(
      'look',
      'Open a web page the way a person sees it: drawn by a browser, at a person’s pace, keeping to the site’s robots rules; it stops at a sign-in or a bot check and says so. Without css: its title, text and links. With css: how many elements match and the first few as HTML, to write or check a reader’s extraction. With module and page instead of url: a picture of that module’s page as the person will see it, drawn with its data, to look at before saying it is done; a page drawn for a row (a tab, a record’s page) is drawn for row (its id or its name) or, without it, the first row it shows on, with its choosers’ first picks. In a build, the page of its draft: drawn in a world of its own on the rows the draft ships and the made-up rows you give (rows: by table, as run takes them), and shown on Ready.',
      {
        url: z.string().optional(),
        css: z.string().optional(),
        module: z.string().optional(),
        page: z.string().optional(),
        row: z.string().optional(),
        rows: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))).optional(),
      },
      async ({ url, css, module: moduleName, page: pageName, row: rowAsked, rows }) =>
        guardAsync(async () => {
          if (!hands) throw new Refused('Pages are not set up in this core.')
          if (moduleName && pageName) {
            // a build in its draft looks at the draft's page: drawn in a world of its own, on the
            // rows the draft ships and the made-up rows given (modules/draft-look.ts)
            const draft = draftOf(world, here.current.turn)
            const drafted = draft ? draftManifest(draft.dir) : null
            const m = world.shape.module(moduleName)
            const ofDraft =
              draft &&
              (!m ||
                (drafted &&
                  typeof drafted !== 'string' &&
                  [drafted.name, drafted.title ?? ''].some(
                    (n) => n.toLowerCase() === moduleName.toLowerCase(),
                  )))
            if (draft && ofDraft) {
              if (!hands.browsers)
                throw new Refused('Alpha has no browser here to draw pages with.')
              const seen = await lookAtDraft(
                world,
                draft,
                pageName,
                { browsers: hands.browsers, rows, row: rowAsked },
                { user: here.current.user.id, turn: here.current.turn },
              )
              return {
                content: [
                  {
                    type: 'text',
                    text: `The draft's page ${pageName}, as the person will see it${seen.on ? ` on ${seen.on}` : ''}, drawn on the rows it ships and the made-up rows given. Ready shows this picture.`,
                  },
                  { type: 'image', data: seen.png.toString('base64'), mimeType: 'image/png' },
                ],
              }
            }
            if (!m) throw new Refused(`There is no module called ${moduleName}.`)
            const name = pageName.replace(/^pages\//, '').replace(/\.html$/, '')
            if (!pagesOf(m).some((p) => p.name === name))
              throw new Refused(`${m.name} has no page called ${name}: keep it first.`)
            if (!hands.browsers) throw new Refused('Alpha has no browser here to draw pages with.')
            // a tab's or a record's page, on a row it is drawn for, with its choosers' first picks
            // a row whose tab is made already, so the picture holds its figures
            const made = (id: string) =>
              !!world.db
                .prepare(
                  "SELECT 1 FROM tab_results WHERE record_id = ? AND kind = 'current' LIMIT 1",
                )
                .get(id)
            const record = previewRow(world, m, name, rowAsked, made)
            const tab = record
              ? tabsOn(world, record).find((t) => t.module.id === m.id && t.page === name)
              : undefined
            const def = tab?.id ? tabDef(world, tab.id) : null
            const choice = def && record ? choosersFor(world, def, record, {}).choice : undefined
            const png = await printPage(world, m, name, {
              browsers: hands.browsers,
              as: 'png',
              ...(record ? { record } : {}),
              ...(choice ? { choice } : {}),
            })
            const on = record ? world.records.get(record) : undefined
            return {
              content: [
                {
                  type: 'text',
                  text: `${m.name}'s page ${name}, as the person will see it${on ? ` on ${world.rowName(on.table, on.record.values) || 'a row'}${choice && Object.keys(choice).length ? ` for ${Object.values(choice).join(', ')}` : ''}` : ''}${def && record && !currentOf(world.db, def.id, record, choice ?? {}) ? ' (its tab is not made for this row yet: alpha.tab() gives nothing until it is)' : ''}:`,
                },
                { type: 'image', data: png.toString('base64'), mimeType: 'image/png' },
              ],
            }
          }
          if (!url) throw new Refused('Give a url, or a module and its page.')
          const engine = hands.browser()
          if (css) return ok(await engine.inspect(url, css))
          const page = await engine.open(url)
          return ok({
            url: page.url,
            status: page.status,
            title: page.title,
            text: page.text.slice(0, 20_000),
            links: page.links.slice(0, 150),
          })
        }),
    ),
    tool(
      'keep',
      [
        'Keep a file in a module: a script, its code (scripts/<name>/run.js, with what it reads beside it), a skill, a how-to only (skills/<name>/SKILL.md with front matter name and description, never code), a workflow (workflows/<name>.md: its front matter with its steps in order, then its brief), a page (pages/…), a component (components/<name>.js), a test (tests/<name>.yaml, on made-up rows) or NOTES.md. Give content, or leave it out to keep what you wrote there with Write. Each keep is a commit in the module’s folder.',
        'Only what is kept is taken in: a file written into a module’s folder with Write or the shell and never kept does nothing (a workflow not kept never runs and shows no button). A workflow needs its steps’ scripts kept first, and goes on only once a try of its code (run, on made-up rows) has passed since it last changed: until then it waits, paused, and the try that passes switches it on.',
        'An agent: agent: its name, with define: { title (its job in a few words), description (when to use it; teammates decide from this), instructions (how it works and what a good answer looks like), model } makes it or changes it, and the Chief of staff alone makes one or changes another. agent with path skills/<name>/SKILL.md or files/… keeps a skill or file in that agent’s folder, and improve a skill you have before making another.',
        'Before you write a page, a component, a script, a workflow or a test, read what it is and when to use each of its parts with guide (about: pages, components, scripts, workflows or tests).',
      ].join('\n'),
      {
        module: z.string().optional(),
        path: z.string().optional(),
        content: z.string().optional(),
        agent: z.string().optional(),
        define: z
          .object({
            name: z.string(),
            title: z.string(),
            description: z.string(),
            instructions: z.string(),
            model: z.string().nullable(),
          })
          .partial()
          .optional(),
      },
      async (a) =>
        guardAsync(async () => {
          if (a.agent) {
            const by = here.current.agent ?? null
            if (a.define) return ok(await keepAgent(world, a.agent, a.define, ctx(), by))
            if (!a.path || a.content === undefined)
              throw new Refused('Give the agent’s file and its words, or define the agent.')
            return ok(await keepAgentFile(world, a.agent, a.path, a.content, ctx(), by))
          }
          if (!a.module || !a.path) throw new Refused('Name the module and the path, or the agent.')
          refuseBeforeBrief(world, here.current.turn, `keeping ${a.path}`)
          const module = world.shape.module(a.module) ?? world.shape.makeModule(a.module, ctx())
          return ok(await keep(world, module, a.path, a.content, ctx()))
        }),
    ),
    tool(
      'guide',
      `What a part of a module is and when to use it, from the kit format’s own words, fetched before a turn writes that part: ${TOPICS.map((t) => `${t.name} (${t.line})`).join('; ')}; and tasks (a task’s place, due, repeat, owner, and the task actions).`,
      { about: z.enum(['tasks', ...TOPIC_NAMES]) },
      // how Alpha takes the part in leads what the part is (doors.ts)
      async ({ about }) =>
        ok(about === 'tasks' ? TASKS : `${DOORS[about] ?? ''}\n\n${guideTopic(about)}`.trim()),
      { alwaysLoad: true },
    ),
  ]
}

// An agent a boundary names, by its name: the Chief of staff, or one on the team.
function agentByName(world: Tooling['world'], name: string): string {
  const n = name.trim().toLowerCase()
  if (n === CHIEF_CARD.name.toLowerCase() || n === CHIEF) return CHIEF
  const a = world.agents.list().find((x) => x.name.toLowerCase() === n || x.id === name)
  if (!a)
    throw new Refused(
      `There is no agent called ${name}; there are ${[CHIEF_CARD.name, ...world.agents.list().map((x) => x.name)].join(', ')}.`,
    )
  return a.id
}

// An automation a boundary names, by its name: in the module given first.
function automationByName(world: Tooling['world'], name: string, module?: string): string {
  const n = name.trim().toLowerCase()
  const all = automations(world).filter((s) => s.name.toLowerCase() === n || s.id === name)
  const s = all.find((x) => x.module === (module ?? null)) ?? all[0]
  if (!s) throw new Refused(`There is no automation called ${name}.`)
  return s.id
}

// A field a boundary names, by its name: in the tables given, else the module's, else any; a name
// in more than one table needs the table.
function fieldByName(
  world: Tooling['world'],
  name: string,
  tables: Table[],
  module?: string,
): string {
  const n = name.trim().toLowerCase()
  const pool = tables.length
    ? tables
    : module
      ? world.shape.tables().filter((t) => t.module.id === module)
      : world.shape.tables()
  const hits = pool.flatMap((t) =>
    t.fields.filter((f) => f.name.toLowerCase() === n || f.id === name).map((f) => ({ t, f })),
  )
  if (!hits.length) throw new Refused(`No table here has a field called ${name}.`)
  if (hits.length > 1)
    throw new Refused(
      `${name} is a field of ${hits.map((h) => h.t.name).join(' and ')}: say which table.`,
    )
  return (hits[0] as { f: { id: string } }).f.id
}
