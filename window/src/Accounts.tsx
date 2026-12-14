// Settings › Members: your own password, everyone's to change; and who may sign in to this Alpha,
// the owner's. Adding someone or making a new link shows a one-time link to pass on; Alpha sends
// no mail.
import { Copy, UserRound } from 'lucide-react'
import { type FormEvent, useCallback, useEffect, useState } from 'react'
import { api, wordsOf } from './api.ts'
import { Spaces } from './Spaces.tsx'
import { dayWords } from './time.ts'
import { Button } from './ui/button.tsx'
import { Confirm } from './ui/dialog.tsx'
import { Field, SecretField } from './ui/field.tsx'
import { Foot } from './ui/foot.tsx'
import { Frame } from './ui/frame.tsx'
import { List, Row, Tile } from './ui/list.tsx'
import { More } from './ui/more.tsx'
import { Pill } from './ui/pill.tsx'
import { DeleteItem } from './ui/popover.tsx'
import { Section } from './ui/section.tsx'

// A one-time link to pass on, shown once.
export function SendLink({ who, url }: { who: string; url: string }) {
  return (
    <Frame className="flex flex-col gap-1.5">
      <p data-step className="text-ink-2 text-md">
        Send this to {who}. It works once, for seven days, and you will not see it again.
      </p>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 truncate text-sm text-ink">{url}</code>
        <Button size="sm" variant="ghost" onClick={() => void navigator.clipboard?.writeText(url)}>
          <Copy className="size-3.5" />
          Copy
        </Button>
      </div>
    </Frame>
  )
}

interface Person {
  id: string
  name: string
  email: string | null
  role: 'owner' | 'member'
  state: 'waiting' | 'in'
  lastIn: string | null
}

// Your own password: the current one, then the new one twice. Other browsers signed in as you are
// signed out; this one stays in.
function YourPassword() {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [said, setSaid] = useState<{ ok: boolean; words: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const differs = !!again && next !== again
  const ready = !!current && next.length >= 12 && next === again && !busy
  const save = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setSaid(null)
    try {
      await api.post('/api/session/password', { current, password: next })
      setCurrent('')
      setNext('')
      setAgain('')
      setSaid({ ok: true, words: 'Changed. Other browsers signed in as you were signed out.' })
    } catch (err) {
      setSaid({ ok: false, words: wordsOf(err) })
    } finally {
      setBusy(false)
    }
  }
  return (
    <Section title="Your password" about="At least 12 characters.">
      <form onSubmit={(e) => void save(e)} className="flex max-w-md flex-col gap-2">
        <SecretField
          aria-label="Your current password"
          placeholder="Your current password"
          autoComplete="current-password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
        />
        <SecretField
          aria-label="A new password"
          placeholder="A new password"
          autoComplete="new-password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
        />
        <SecretField
          aria-label="The new password again"
          placeholder="The new password again"
          autoComplete="new-password"
          value={again}
          onChange={(e) => setAgain(e.target.value)}
        />
        <Foot
          words={
            <>
              {differs && <span className="text-ink-3 text-sm">The two new ones differ.</span>}
              {said && (
                <span className={said.ok ? 'text-ink-2 text-sm' : 'text-bad text-sm'}>
                  {said.words}
                </span>
              )}
            </>
          }
        >
          <Button type="submit" size="sm" disabled={!ready}>
            Change password
          </Button>
        </Foot>
      </form>
    </Section>
  )
}

// People: your password for everyone; who may sign in, for the owner.
export function AccountsSection({ owner, space }: { owner: boolean; space: boolean }) {
  return (
    <div className="flex flex-col gap-8">
      <YourPassword />
      {/* in a space of a hosted Alpha: whoever runs it sees the people, each in their own (rules A9) */}
      {space ? <Spaces /> : owner && <People />}
    </div>
  )
}

function People() {
  const [people, setPeople] = useState<Person[] | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [link, setLink] = useState<{ who: string; url: string } | null>(null)
  const [leaving, setLeaving] = useState<Person | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const load = useCallback(() => {
    api.get<Person[]>('/api/accounts').then(setPeople, (e) => setProblem(wordsOf(e)))
  }, [])
  useEffect(() => load(), [load])
  // true once the core did it
  const act = async (fn: () => Promise<unknown>): Promise<boolean> => {
    setProblem(null)
    try {
      await fn()
      load()
      return true
    } catch (err) {
      setProblem(wordsOf(err))
      return false
    }
  }
  const add = (e: FormEvent) => {
    e.preventDefault()
    void act(async () => {
      const made = await api.post<{ link: string }>('/api/accounts', { name, email })
      setLink({ who: name.trim(), url: made.link })
      setName('')
      setEmail('')
    })
  }
  return (
    <Section title="Members" about="Who can sign in to this Alpha. Only you see this.">
      {people && (
        <List>
          {people.map((p) => (
            <Row
              key={p.id}
              lead={
                <Tile>
                  <UserRound className="size-4" />
                </Tile>
              }
              title={
                <span className="flex items-center gap-2">
                  {p.name}
                  {p.role === 'owner' && <Pill>Owner</Pill>}
                  {p.state === 'waiting' && <Pill tone="warn">Has not signed in yet</Pill>}
                </span>
              }
              sub={`${p.email ?? ''}${p.lastIn ? ` · last in ${dayWords(p.lastIn)}` : ''}`}
              actions={
                p.role === 'owner' ? undefined : (
                  <>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        void act(async () => {
                          const made = await api.post<{ link: string }>(
                            `/api/accounts/${p.id}/link`,
                          )
                          setLink({ who: p.name, url: made.link })
                        })
                      }
                    >
                      New link
                    </Button>
                    <More label={`More for ${p.name}`} shown>
                      {(close) => (
                        <DeleteItem
                          onClick={() => {
                            close()
                            setLeaving(p)
                          }}
                        />
                      )}
                    </More>
                  </>
                )
              }
            />
          ))}
        </List>
      )}
      <form onSubmit={add} className="flex gap-2">
        <Field
          className="flex-1"
          aria-label="Their name"
          placeholder="Their name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Field
          className="flex-1"
          type="email"
          aria-label="Their email"
          placeholder="Their email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Button type="submit" size="sm" disabled={!name.trim() || !email.trim()}>
          Add
        </Button>
      </form>
      {link && <SendLink {...link} />}
      {problem && <p className="text-bad text-md">{problem}</p>}
      <Confirm
        open={!!leaving}
        title={`Delete ${leaving?.name}’s sign-in?`}
        yes="Delete"
        done={{ words: `${leaving?.name} can no longer sign in.` }}
        onClose={() => setLeaving(null)}
        onYes={() => {
          const p = leaving
          setLeaving(null)
          return p ? act(() => api.post(`/api/accounts/${p.id}/remove`)) : false
        }}
      >
        They can no longer sign in. What they did stays in Logs under their name.
      </Confirm>
    </Section>
  )
}
