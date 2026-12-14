// The people of a hosted Alpha, for whoever runs it (docs/rules.md, A9; ui-rules S12): each with a space of
// their own, so here is only who they are and the day they were last in; Open goes into one (A10).
// Adding someone makes their space, which takes the machine some seconds, and gives a one-time link
// to pass on. Anyone else who signs in here sees none of this.
import type { SpacesView } from '@alpha/core/api'
import { UserRound } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { SendLink } from './Accounts.tsx'
import { api } from './api.ts'
import { dayWords } from './time.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Busy } from './ui/busy.tsx'
import { Button } from './ui/button.tsx'
import { useLoad } from './ui/failed.tsx'
import { Field } from './ui/field.tsx'
import { List, Row, Tile } from './ui/list.tsx'
import { Pill } from './ui/pill.tsx'
import { Section } from './ui/section.tsx'
import { startAgain } from './Visit.tsx'

export function Spaces() {
  const { data, retry } = useLoad<SpacesView>('/api/spaces')
  const [person, setPerson] = useState('')
  const [email, setEmail] = useState('')
  const [link, setLink] = useState<{ who: string; url: string } | null>(null)
  const [making, setMaking] = useState(false)
  const { busy, problem, act } = useAct(retry)
  // the door says there is nothing here to anyone but whoever runs it
  if (!data) return null
  const given = (who: string, r: { link: string | null }) =>
    setLink(r.link ? { who, url: r.link } : null)
  const add = (e: FormEvent) => {
    e.preventDefault()
    const who = person.trim()
    setMaking(true)
    void act(async () => {
      given(who, await api.post<{ link: string | null }>('/api/spaces', { person: who, email }))
      setPerson('')
      setEmail('')
    }).finally(() => setMaking(false))
  }
  return (
    <Section
      title="People"
      about="Everyone with a space on this Alpha, and when they were last in. Nobody sees into another’s. You can open one to see how they use it and to put something right."
    >
      <List>
        {data.people.map((p) => (
          <Row
            key={p.name}
            lead={
              <Tile>
                <UserRound className="size-4" />
              </Tile>
            }
            title={
              <span className="flex items-center gap-2">
                {p.person}
                {p.you && <Pill>You</Pill>}
                {!p.lastIn && !p.you && <Pill tone="warn">Has not signed in yet</Pill>}
              </span>
            }
            sub={`${p.email}${p.lastIn ? `, last in: ${dayWords(p.lastIn)}` : ''}`}
            actions={
              p.you ? undefined : (
                <>
                  {!p.lastIn && (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() =>
                        void act(async () =>
                          given(p.person, await api.post(`/api/spaces/${p.name}/link`, {})),
                        )
                      }
                    >
                      New link
                    </Button>
                  )}
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      void act(async () => {
                        await api.post(`/api/spaces/${p.name}/open`)
                        startAgain()
                      })
                    }
                  >
                    Open
                  </Button>
                </>
              )
            }
          />
        ))}
      </List>
      <form onSubmit={add} className="flex gap-2">
        <Field
          className="flex-1"
          aria-label="Their name"
          placeholder="Their name"
          value={person}
          disabled={busy}
          onChange={(e) => setPerson(e.target.value)}
        />
        <Field
          className="flex-1"
          type="email"
          aria-label="Their email"
          placeholder="Their email"
          value={email}
          disabled={busy}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Button
          type="submit"
          size="sm"
          busy={making}
          disabled={busy || !person.trim() || !email.trim()}
        >
          Add
        </Button>
      </form>
      {making && <Busy className="text-ink-3 text-sm">Making their space</Busy>}
      <Refusal words={problem} />
      {link && <SendLink {...link} />}
    </Section>
  )
}
