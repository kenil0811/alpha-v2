// What a journey is: its fixtures, the plugins its Alpha has on, and its steps, each the person's
// own action or the scheduler's, with the checks on the world after it (run.ts runs them).
import { z } from 'zod'
import { AccountPress } from './account-steps.ts'
import { Build } from './build-steps.ts'
import { Check } from './checks.ts'
import { Interview, PluginPress } from './plugin-steps.ts'
import { MemberAdd, StoryPress } from './story-steps.ts'
import { Travel } from './travel.ts'
import { Edit, MemoryPage, Press, Remove, Reset, RowTab } from './window.ts'
import { CardAnswer, RunWorkflow, SwitchRow } from './workflow-steps.ts'

export const Journey = z.object({
  name: z.string(),
  title: z.string(),
  why: z.string(),
  fixtures: z.string().optional(), // its own recorded answers, in journeys/fixtures/journeys/<name>
  // the plugins this Alpha has switched on, as its alpha.yaml names them (plugins: [interviews]);
  // none when it names none (rules P1)
  plugins: z.array(z.string()).optional(),
  // unset: the Alpha starts with no way to Claude, as a fresh one does, until the story's Claude
  // chapter is given the runner's own token ({claude}); otherwise the runner's token from the start
  claude: z.literal('unset').optional(),
  // Alpha's own agents (the Module builder) kept at the start, as a started Alpha keeps them
  // (main.ts); none otherwise, so the journeys written before them count only the firm's agents
  alpha_agents: z.boolean().optional(),
  steps: z.array(
    z.object({
      say: z.string().optional(),
      as: z.string().optional(), // said by this member, by name, not the owner (memory step 1)
      in: z.string().optional(), // say it in this module's Conversation
      to: z.string().optional(), // say it to this agent, in its own conversation
      named: z.array(z.string()).optional(), // the agents picked with @ in the message

      // the first waiting card answered; an automation's draft can be sent with Always when offered; on
      // its own page, through the window's routes
      answer: z
        .object({
          choice: z.string(),
          always: z.boolean().optional(),
          on_page: z.boolean().optional(),
        })
        .optional(),
      // a folder of files given to Alpha, copied from the repository so the journey owns it
      folder: z.object({ from: z.string(), only: z.string().optional() }).optional(),
      // files dropped on a row in the window, as the person drops them (a client's exports)
      drop: z
        .object({
          from: z.string(),
          only: z.string().optional(),
          on: z.object({ table: z.string(), row: z.string() }),
        })
        .optional(),
      // an account connected on recorded answers (journeys/fixtures), never a real one; kept: false
      // connects it as Settings › Connections does, copying nothing (rules D22)
      connect: z
        .object({ connector: z.string(), account: z.string(), kept: z.boolean().default(true) })
        .optional(),
      // a made-up site served on this Mac from the repository; later steps say it as {site}. Named
      // again with a state, it serves that state's pages at the same address (site.ts)
      site: z.object({ from: z.string(), state: z.string().optional() }).optional(),
      // a made-up connector added from a folder, its {site}, {other} and {host} said as the site's
      // (by its name, by another, and its host), connected and read once
      connector: z.object({ from: z.string(), account: z.string() }).optional(),
      // the customer's own step done: a file of this name in the journey's own
      // folder ({tmp}, the account a made-up connector is connected to)
      customer_does: z.string().optional(),
      // Run now on an agent's automation, as the person presses it: its first, or the one named
      run_now: z.object({ agent: z.string(), name: z.string().optional() }).optional(),
      // Try again on a connection waiting for the customer, by its connector
      try_again: z.string().optional(),
      // a table renamed as the person renames it, by double-clicking its name
      rename: z.object({ table: z.string(), to: z.string() }).optional(),
      // Sync, as the person presses it on a connection, by its connector
      read_now: z.string().optional(),
      // Ask before agents and scripts open a new website, in Permissions, through the window's route
      ask_before_sites: z.boolean().optional(),
      // the rule waiting on its Save card approved in Permissions, by its name, through the
      // window's routes
      approve_rule: z.string().optional(),
      // a boundary's words rewritten on its line, as the person double-clicks and types them: the
      // line by a pattern of its words, and the new words
      rewrite: z.object({ line: z.string(), to: z.string() }).optional(),
      // a line of a table written as text changed on Setup, as the person types it: the line by a
      // pattern of its words (none: a new line under a heading) and its new words
      rules_text: z
        .object({
          table: z.string(),
          line: z.string().optional(),
          under: z.string().optional(),
          to: z.string(),
        })
        .optional(),
      // a boundary switched off or on from its line, as the person does, by a pattern of its words
      switch: z.object({ line: z.string(), on: z.boolean() }).optional(),
      // a kit installed from a folder, its automations on when the journey says so (all, or those named)
      kit: z
        .object({
          from: z.string(),
          automations: z.union([z.enum(['on', 'paused']), z.array(z.string())]).default('paused'),
          signed: z.boolean().optional(), // from a pack signed with a key the journey makes (M1)
          update: z.boolean().optional(), // a newer version of a kit already installed
        })
        .optional(),
      // a person's computer through a stand-in Bridge: lends a folder, a file put in it, away, back
      bridge: z
        .object({
          lend: z.string().optional(),
          put: z.object({ name: z.string(), text: z.string() }).optional(),
          away: z.boolean().optional(),
          back: z.boolean().optional(),
          pause: z.boolean().optional(), // paused by its person there, or resumed (false)
          calendar: z.boolean().optional(), // its Calendar lent, through a stand-in helper
          contacts: z.boolean().optional(), // its Contacts lent, through the same stand-in
          ai: z.boolean().optional(), // its AI work lent, read from the history's titles
          // its browsing history lent, through the Bridge's browsing reader on recorded answers
          browsing: z.boolean().optional(),
        })
        .optional(),
      // so many days on for what Alpha knows: memories whose last day comes before have ended, and a
      // turn's Now says that day (memory step 2)
      days_pass: z.number().int().positive().optional(),
      // the scheduler's tick: automations whose time or change has come run now, or so many days on
      due: z.union([z.boolean(), z.object({ days: z.number() })]).optional(),
      // a button on a plugin's screen pressed, or the screen read, through its own routes
      plugin: PluginPress.optional(),
      // an agent's cards answered one at a time as they come, as the person answers them
      interview: Interview.optional(),
      // a build on New module: the words sent to the Module builder, its cards answered (build-steps.ts)
      build: Build.optional(),
      // a module laid down here, exported, brought in on a second Alpha, changed (travel.ts)
      travel: Travel.optional(),
      // Set up Alpha pressed through its own routes, as the person goes through it (story-steps.ts)
      story: StoryPress.optional(),
      // Disconnect or Delete on an account line, through the window's routes
      accounts: AccountPress.optional(),
      // someone added to this Alpha by the owner, to join through their own story
      member: MemberAdd.optional(),
      // every waiting card of an automation's rows decided: each row not yet decided takes this choice
      review: z.object({ choice: z.string(), words: z.string().optional() }).optional(),
      // Revert from Activity, as the person: the newest run or turn that wrote rows, or revert
      revert: z.enum(['last_run', 'last_turn', 'last_revert']).optional(),
      // two people merged by the person, by their names, and one merged in let go
      merge: z.object({ keep: z.string(), other: z.string() }).optional(),
      unmerge: z.string().optional(),
      row_tab: RowTab.optional(), // a tab on a row, as the person uses it (window.ts)
      press: Press.optional(), // a row's button pressed, as the person presses it (window.ts)
      // Run now on a module's workflow, a source switched off or on, a card answered on its page
      run_workflow: RunWorkflow.optional(),
      switch_row: SwitchRow.optional(),
      card: CardAnswer.optional(),
      memory_page: MemoryPage.optional(), // a memory changed, deleted or reverted (window.ts)
      // a value typed over a row's, a row removed, Reset on a value: in the window (window.ts)
      edit: Edit.optional(),
      remove: Remove.optional(),
      reset: Reset.optional(),
      // a check that waits on what it names, as a rule of docs/rules.md does, passes while it
      // fails, and fails the day it holds, until its waits comes off
      checks: z
        .array(z.intersection(Check, z.object({ waits: z.string().min(1).optional() })))
        .default([]),
    }),
  ),
})
