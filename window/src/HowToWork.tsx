// How to work: how the person wants things done, in their words (step 2's plan, 28 Nov), drawn the
// same in Settings › Boundaries (everyone's and the person's own), a module's Setup (the module's)
// and an agent's page (its own: what the firm wants of a kit's agent, step 4). Nothing in code holds
// them, so each says "Alpha follows this". + adds one typed in place and kept as typed (everyone's
// on Settings, else the module's or the agent's); a double-click changes one's words as typed; ✕
// forgets one on a yes, with Undo at the foot (the short list, R8). A kit's own line says so in its light line and has only its switch: its
// next update would undo a change or bring back a delete (L44).
import type { HowLineView } from '@alpha/core/api'
import { BookmarkCheck } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { api } from './api.ts'
import { useAct } from './ui/act.tsx'
import { Failed, useFailed } from './ui/failed.tsx'
import { Tile } from './ui/list.tsx'
import { notify } from './ui/notice.tsx'
import { ShortList } from './ui/shortlist.tsx'
import { Switch } from './ui/switch.tsx'

const FOR: Record<HowLineView['for'], string> = {
  everyone: 'for everyone here',
  me: 'for you',
  module: 'in this module',
  agent: 'its own',
}

export function HowToWork({
  version,
  module,
  agent,
}: {
  version: number
  module?: { id: string; name: string } // a module's own
  agent?: { id: string; name: string } // an agent's own; neither: everyone's and the person's
}) {
  const [lines, setLines] = useState<HowLineView[] | null>(null)
  // by their ids: a place given afresh on each draw is still the same place
  const moduleId = module?.id
  const agentId = agent?.id
  const { failed, ok, fail } = useFailed()
  const load = useCallback(() => {
    const q = agentId
      ? `?agent=${encodeURIComponent(agentId)}`
      : moduleId
        ? `?module=${encodeURIComponent(moduleId)}`
        : ''
    api.get<HowLineView[]>(`/api/how${q}`).then(ok(setLines), fail)
  }, [moduleId, agentId, ok, fail])
  useEffect(() => {
    if (version >= 0) load()
  }, [load, version])
  const { busy, act } = useAct(load)
  const turn = (l: HowLineView, on: boolean) =>
    act(async () => {
      await api.post(`/api/how/${l.id}/${on ? 'on' : 'off'}`)
      if (!on)
        notify({
          words: 'Switched off.',
          undo: () => void api.post(`/api/how/${l.id}/on`).then(load),
        })
    })
  const after = <T,>(p: Promise<T>) => p.finally(load)
  // a kit's own line has its switch, on for good where its maintainer manages the module
  const switchOf = (l: HowLineView) => {
    if (!l.kit) return null
    const stays = !!l.managed && !l.offAt
    return (
      <Switch
        checked={!l.offAt}
        disabled={busy || stays}
        label={l.words}
        named
        tip={stays ? `${l.kit} is managed by ${l.managed}: its own lines stay on` : undefined}
        onChange={(on) => void turn(l, on)}
      />
    )
  }
  return (
    <ShortList
      title="How to work"
      about={
        agent
          ? `How ${agent.name} works here, kept through every update. Alpha follows these; nothing in code holds them. + adds one as you write it; a double-click changes one.`
          : module
            ? `How things are done in ${module.name}. Alpha follows these; nothing in code holds them. + adds one as you write it; a double-click changes one.`
            : 'How things are done here, for everyone. Alpha follows these; nothing in code holds them. + adds one as you write it, or say “from now on…” to Alpha; a double-click changes one.'
      }
      items={lines}
      failed={failed}
      onRetry={load}
      keyOf={(l) => l.id}
      wordsOf={(l) => l.words}
      subOf={(l) =>
        [
          l.offAt ? 'Switched off' : 'Alpha follows this',
          l.kit ? `from ${l.kit}` : null,
          `${l.heading ? `${l.heading}, ` : ''}${FOR[l.for]}`,
        ]
          .filter(Boolean)
          .join(' · ')
      }
      lead={() => (
        <Tile>
          <BookmarkCheck className="size-4" />
        </Tile>
      )}
      fixed={(l) =>
        l.kit
          ? `This line is ${l.kit}’s own: its next update would undo a change. Switch it off and add your own.`
          : null
      }
      dimmed={(l) => !!l.offAt}
      controlsOf={switchOf}
      addLabel="Add"
      onAdd={(words) =>
        after(
          api.post('/api/how', {
            words,
            ...(agentId ? { agent: agentId } : moduleId ? { module: moduleId } : {}),
          }),
        )
      }
      onEdit={(l, words) => after(api.post(`/api/how/${l.id}`, { words }))}
      remove={{
        title: 'Delete this line?',
        yes: 'Delete',
        done: 'Deleted.',
        what: (l) => `Alpha stops doing it from now on: “${l.words}”.`,
        run: (l) => after(api.post(`/api/rules/${l.id}/remove`)),
        undo: (l) => void api.post(`/api/rules/${l.id}/back`).then(load),
      }}
    />
  )
}
