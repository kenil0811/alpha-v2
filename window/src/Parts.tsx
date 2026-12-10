// Every part of the window on one page (#/parts, not in the rail), so a change to a part is seen in
// light and dark before a screen uses it: the shots take this page too.
import { Bot, Mail } from 'lucide-react'
import { useRef, useState } from 'react'
import { ActList } from './acts.tsx'
import { Preview } from './CardBox.tsx'
import { RUN_STATE } from './runState.ts'
import { MOD } from './time.ts'
import { Button, IconButton } from './ui/button.tsx'
import { Actions, Card } from './ui/card.tsx'
import { Choices } from './ui/choices.tsx'
import { CodeLine } from './ui/code-line.tsx'
import { Cut, Cuts } from './ui/cut.tsx'
import { SaidOn, SayLine } from './ui/discussion.tsx'
import { Dot, SIGNAL_WORDS } from './ui/dot.tsx'
import { DropZone } from './ui/drop-zone.tsx'
import { Field, Select } from './ui/field.tsx'
import { FileLine } from './ui/file-line.tsx'
import { Group, Item } from './ui/group.tsx'
import { List, Row, Tile } from './ui/list.tsx'
import { Part } from './ui/part.tsx'
import { Choice, Kbd, Label, Pill, Topic } from './ui/pill.tsx'
import { Question } from './ui/question.tsx'
import { Section } from './ui/section.tsx'
import { Segmented } from './ui/segmented.tsx'
import { SideItem, SideList } from './ui/side-list.tsx'
import { SidePanel } from './ui/side-panel.tsx'
import { SmallCell, SmallRow, SmallTable } from './ui/small-table.tsx'
import { Speak } from './ui/speak.tsx'
import { Stages } from './ui/stages.tsx'
import { StepChip, StepChips } from './ui/step-chips.tsx'
import { Switch } from './ui/switch.tsx'
import { TickBox } from './ui/tick-box.tsx'
import { UpdateNow } from './ui/update-now.tsx'
import { type Answer, Chat, YesNo } from './ui/yes-no.tsx'

// made-up lines for the discussion's sample
const SAID = [
  {
    id: 'say_1',
    by: { kind: 'person' as const, id: 'u_a', name: 'Kenil' },
    words: 'Harbour Dance would start in spring if we have packs. Is a balance per client hard?',
    at: '2026-12-08T10:12:00Z',
    changed: null,
  },
  {
    id: 'say_2',
    by: { kind: 'alpha' as const, id: 'ag_a', name: 'Workspace' },
    words: 'Packs are a counter that goes down; monthly renewal needs stored cards.',
    at: '2026-12-09T09:40:00Z',
    changed: { at: '2026-12-09T09:45:00Z', by: 'Kenil' },
  },
]

// a field's choices, as the parts page shows them
const CHOICES = {
  choices: [
    'Clients',
    'Leads',
    'Insurers',
    'Brokers',
    'Lenders',
    'Partners',
    'Vendors',
    'Staff',
    'Won',
    'Lost',
  ],
  tones: { Won: 'good', Lost: 'bad' },
}

export function Parts() {
  const [view, setView] = useState<'table' | 'board'>('table')
  const [on, setOn] = useState(true)
  const [cut, setCut] = useState<'all' | 'failed'>('all')
  const [answer, setAnswer] = useState<Answer>(null)
  const said = useRef<HTMLInputElement>(null)
  const [saying, setSaying] = useState('')
  const [unheard, setUnheard] = useState<string | null>(null)
  return (
    <div className="flex h-full min-h-0">
      <div className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-3xl flex-col gap-8 px-8 py-7">
          <h1 className="text-2xl text-ink">Parts</h1>
          <Section
            title="Buttons"
            about="Plain, primary, soft, ghost, warn; two sizes; an icon button. Each tints under the pointer."
          >
            <div className="flex flex-wrap items-center gap-2">
              <Button>Sync</Button>
              <Button variant="primary">Send</Button>
              <Button variant="soft">Open page</Button>
              <Button variant="ghost">Decline</Button>
              <Button variant="warn">Disconnect</Button>
              <Button size="sm">Small</Button>
              <Button disabled>Disabled</Button>
              <IconButton label="Mail">
                <Mail className="size-4" />
              </IconButton>
            </div>
          </Section>
          <Section
            title="Yes and no, and what to paste"
            about="One thing’s yes and no is a tick and a cross; what to paste elsewhere sits in a line with its copy button."
          >
            <div className="flex flex-wrap items-center gap-3">
              <YesNo value={answer} onChange={setAnswer} />
              <CodeLine className="w-fit" text="claude setup-token" />
            </div>
          </Section>
          <Section
            title="Answers to pick from"
            about="A question’s long answers, or more than two, as a list; the recommended one marked, with why."
          >
            <Choices
              options={[
                'Same gap for every dog',
                'Each dog has its own gap',
                'We book the next one at the end of each groom',
              ]}
              recommends={{
                answer: 'Each dog has its own gap',
                why: 'Coat and breed change how often a dog needs grooming.',
              }}
              busy={false}
              onAnswer={() => undefined}
            />
            <Choices
              options={['Invoices', 'Quotes', 'Receipts', 'Not sure, you decide']}
              busy={false}
              onAnswer={() => undefined}
              many
            />
          </Section>
          <Section
            title="Stages"
            about="Where a flow stands: each stage done ticked, the one at hand marked (a build on New module)."
          >
            <Stages stages={['Understand', 'Brief', 'Build', 'Ready']} at={1} />
          </Section>
          <Section
            title="Step chips"
            about="Things done in order, a short chip each with an arrow between, wrapping where the row is full: its name and, in light words, what it changes (a workflow’s steps)."
          >
            <StepChips>
              {[
                <StepChip key="1" name="Source jobs" words="Adds to Jobs" href="#/parts" />,
                <StepChip
                  key="2"
                  name="Rank jobs"
                  words="Sets Fit, Score and About"
                  href="#/parts"
                />,
                <StepChip key="3" name="Shortlist" words="Marks Shortlisted" href="#/parts" />,
              ]}
            </StepChips>
          </Section>
          <Section
            title="Small table"
            about="A few rows inside a card: light column names, a hairline over each row, no frame or foot (Setup’s Tables, Settings › Workflows)."
          >
            <SmallTable
              head={[
                { name: 'Workflow' },
                { name: 'Starts', className: 'w-56' },
                { name: 'Rows', className: 'w-16', end: true },
              ]}
            >
              <SmallRow>
                <SmallCell>
                  <a href="#/parts" className="truncate text-ink hover:underline">
                    Find jobs
                  </a>
                </SmallCell>
                <SmallCell className="text-ink-2">Every day at 07:00</SmallCell>
                <SmallCell end className="text-ink-3 tabular-nums">
                  16
                </SmallCell>
              </SmallRow>
              <SmallRow>
                <SmallCell>
                  <a href="#/parts" className="truncate text-ink hover:underline">
                    Prepare an application
                  </a>
                </SmallCell>
                <SmallCell className="text-ink-2">When a job becomes Shortlisted</SmallCell>
                <SmallCell end className="text-ink-3 tabular-nums">
                  3
                </SmallCell>
              </SmallRow>
            </SmallTable>
          </Section>
          <Section title="Pills and labels" about="States only in green, amber and red.">
            <div className="flex flex-wrap items-center gap-2">
              <Pill>Paused</Pill>
              <Pill tone="good">Done</Pill>
              <Pill tone="warn">Needs you</Pill>
              <Pill tone="bad">{RUN_STATE.failed[0]}</Pill>
              <Pill tone="accent">You said</Pill>
              <Pill tone="faint">No model</Pill>
              <Topic>Deals</Topic>
              <Label>Goes outside Alpha</Label>
              <Kbd>{MOD}K</Kbd>
            </div>
          </Section>
          <Section
            title="Acts"
            about="Every act with its one word and its one icon; an always-worded one never shows as an icon alone."
          >
            <ActList />
          </Section>
          <Section title="Controls">
            <div className="flex flex-wrap items-center gap-3">
              <Segmented
                label="View"
                value={view}
                onChange={setView}
                options={[
                  { value: 'table', label: 'Table' },
                  { value: 'board', label: 'Board' },
                ]}
              />
              <Switch checked={on} onChange={setOn} label="An automation" />
              <Field placeholder="A field" />
              <Select defaultValue="Waiting">
                <option>Waiting</option>
                <option>Passed</option>
              </Select>
            </div>
            <div className="mt-3 max-w-md">
              <TickBox
                checked={on}
                onChange={setOn}
                label="Include my setup"
                sub="3 setup rows and 1 line"
              />
            </div>
          </Section>
          <Section title="The mic in a message box">
            <div className="flex max-w-md items-center gap-2 rounded-xl border border-line bg-surface py-1.5 pr-1.5 pl-3">
              <input
                ref={said}
                value={saying}
                onChange={(e) => setSaying(e.target.value)}
                placeholder="In Alpha’s Mac app, press the mic and speak"
                aria-label="A message box"
                className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-3"
              />
              <Speak area={said} words={saying} setWords={setSaying} onProblem={setUnheard} />
            </div>
            {unheard && <div className="mt-2 text-bad text-sm">{unheard}</div>}
          </Section>
          <Section title="A file made from a conversation">
            <div className="flex flex-col gap-2">
              <FileLine
                name="Ledger export"
                state="making"
                now="Invoices"
                done={1}
                of={2}
                rows={12000}
              />
              <FileLine
                name="Ledger export.xlsx"
                state="made"
                rows={22500}
                sheets={3}
                size={1_240_000}
                onSave={() => undefined}
              />
              <FileLine
                name="Week summary.docx"
                state="made"
                rows={0}
                sheets={1}
                size={10_400}
                onSave={() => undefined}
                saving
              />
              <FileLine
                name="Ledger export.xlsx"
                state="made"
                rows={12000}
                sheets={1}
                size={610_000}
                onSave={() => undefined}
                missing={[{ name: 'Invoices', why: 'Ledger did not answer.' }]}
                onRetry={() => undefined}
              />
              <FileLine
                name="Ledger export"
                state="failed"
                rows={0}
                problem="Ledger is not connected."
                onRetry={() => undefined}
              />
            </div>
          </Section>
          <Section title="A row’s discussion">
            <div className="flex flex-col gap-3">
              <div className="flex flex-col">
                {SAID.map((s) => (
                  <SayLine key={s.id} say={s} onChange={() => undefined} />
                ))}
              </div>
              <SaidOn
                said={{ count: 3, last: 'Kenil', words: 'Then packs first, renewals later.' }}
              />
              <SaidOn
                said={{ count: 3, last: 'Kenil', words: 'Then packs first, renewals later.' }}
                last
              />
            </div>
          </Section>
          <Section title="A list">
            <List>
              <Row
                lead={
                  <Tile>
                    <Mail className="size-4" />
                  </Tile>
                }
                title="Gmail"
                sub="you@example.com · last read 20 Oct at 09:12"
                actions={
                  <>
                    <Pill tone="good">Connected</Pill>
                    <Button size="sm">Sync</Button>
                  </>
                }
              />
              <Row
                indent
                lead={<Bot className="size-4 text-ink-3" />}
                title="An automation"
                sub="Runs every day at 07:00"
                actions={<Switch checked={on} onChange={setOn} label="An automation" />}
              />
            </List>
          </Section>
          <Section
            title="Groups in a card"
            about="Each group says what it does once; its lines are their words."
          >
            <Part title="Rules">
              <Group
                title="Must have"
                says="A job that misses one is marked Not a fit."
                action={
                  <Button size="sm" variant="ghost">
                    Add
                  </Button>
                }
              >
                <Item title="Pay is at least 70000" />
                <Item
                  title={
                    <>
                      A team I would enjoy <Pill>Alpha judges</Pill>
                    </>
                  }
                />
              </Group>
              <Group title="Counts a lot" says="Adds three to the job’s score.">
                <Item title="Works from home" />
              </Group>
            </Part>
          </Section>
          <Section title="A card">
            <Card
              label="Goes outside Alpha"
              waits="Needs you"
              title="Send the reply to the broker?"
              restsOn={['your message: “ask the broker for the CIM”']}
              cannotUndo="An email can’t be taken back once it goes."
            >
              <Preview
                detail={
                  'To: broker@example.com\nSubject: The CIM\n\nThanks, please send the CIM once the NDA is signed.'
                }
              />
              <Actions>
                <Button variant="primary">Send</Button>
                <Button>Decline</Button>
                <Chat onClick={() => undefined} />
              </Actions>
            </Card>
            {/* a decision, with what the agent asking recommends (rules C1, C2) */}
            <Question
              words="Order the new oven?"
              options={['Yes', 'No']}
              recommends={{ answer: 'Yes', why: 'The old one failed twice this month.' }}
              decision={{
                what: 'Order the new oven',
                amount: '$4,000',
                owner: 'Kenil',
                by: '2026-12-15',
              }}
              busy={false}
              onAnswer={() => undefined}
            />
          </Section>
          <Section
            title="Choices"
            about="Each choice in its own colour by its place; a state keeps its tone."
          >
            <div className="flex flex-wrap items-center gap-2">
              {CHOICES.choices.map((c) => (
                <Choice key={c} of={CHOICES} value={c} />
              ))}
            </div>
          </Section>
          <Section title="Signals" about="One dot for what a place holds; its words on hover.">
            <div className="flex flex-wrap items-center gap-4 text-md text-ink-2">
              {(['now', 'yes', 'read', 'running'] as const).map((s) => (
                <span key={s} className="inline-flex items-center gap-2">
                  <Dot s={s} />
                  {SIGNAL_WORDS[s]}
                </span>
              ))}
            </div>
          </Section>
          <Section title="Cuts" about="Cuts of one list, each with its count, one picked.">
            <Cuts label="Show">
              <Cut on={cut === 'all'} count={42} onClick={() => setCut('all')}>
                All
              </Cut>
              <Cut on={cut === 'failed'} count={3} onClick={() => setCut('failed')}>
                {RUN_STATE.failed[0]}
              </Cut>
            </Cuts>
          </Section>
          <Section
            title="A drop zone"
            about="Drop files on it or click to choose; what is there sits inside."
          >
            <DropZone onFiles={() => undefined} />
          </Section>
          <Section
            title="A side list"
            about="A list on the left, the chosen one’s page on the right."
          >
            <div className="grid grid-cols-[170px_1fr] gap-7">
              <SideList label="Sections">
                <SideItem on href="#/parts">
                  Model
                </SideItem>
                <SideItem on={false} href="#/parts">
                  Modules
                </SideItem>
              </SideList>
              <p className="text-ink-2 text-md">The chosen one’s page.</p>
            </div>
          </Section>
          <Section
            title="Sync, Run now"
            about="When it last happened just before the button; the full time on hover."
          >
            <UpdateNow
              label="Sync"
              at={new Date(Date.now() - 12 * 60_000).toISOString()}
              busy={false}
              onClick={() => undefined}
            />
          </Section>
          <Section
            title="Where a link goes"
            about="Rest the pointer on a link: a line at the window’s foot names where it goes."
          >
            <div className="flex gap-4 text-md">
              <a className="text-accent underline underline-offset-3" href="#/settings/usage">
                Usage
              </a>
              <a
                className="text-accent underline underline-offset-3"
                href="https://example.com/"
                target="_blank"
                rel="noreferrer"
              >
                An outside page
              </a>
            </div>
          </Section>
        </div>
      </div>
      <SidePanel title="A side panel" onClose={() => undefined}>
        <div className="flex flex-col gap-3 p-4.5">
          <div className="font-medium font-serif text-2xl text-ink">$810,000</div>
          <Pill tone="neutral" className="self-start">
            Computed
          </Pill>
          <p className="text-ink text-md">
            Asking price × (1 − down payment 10%) − seller note 0%.
          </p>
        </div>
      </SidePanel>
    </div>
  )
}
