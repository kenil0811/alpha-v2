// How to work: how the person wants things done, in their words (step 2's plan, 28 Nov), drawn the
// same in Settings › Boundaries (everyone's and the person's own) and a module's Setup (the
// module's). Nothing in code holds them, so each says "Alpha follows this". Add starts the
// conversation, as Alpha must understand them; a double-click changes one's words as typed; ✕
// forgets one on a yes, with Undo at the foot (the short list, R8).
import type { HowLineView } from '@alpha/core/api'
import { BookmarkCheck } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { api } from './api.ts'
import { startAsk } from './ask.ts'
import { Tile } from './ui/list.tsx'
import { ShortList } from './ui/shortlist.tsx'

const FOR: Record<HowLineView['for'], string> = {
  everyone: 'for everyone here',
  me: 'for you',
  module: 'in this module',
}

export function HowToWork({
  version,
  module,
  addWith = 'From now on, ',
}: {
  version: number
  module?: { id: string; name: string } // a module's own; none: everyone's and the person's
  addWith?: string
}) {
  const [lines, setLines] = useState<HowLineView[] | null>(null)
  const load = useCallback(() => {
    api
      .get<HowLineView[]>(`/api/how${module ? `?module=${encodeURIComponent(module.id)}` : ''}`)
      .then(setLines, () => setLines([]))
  }, [module])
  useEffect(() => {
    if (version >= 0) load()
  }, [load, version])
  const after = <T,>(p: Promise<T>) => p.finally(load)
  return (
    <ShortList
      title="How to work"
      about={
        module
          ? `How things are done in ${module.name}. Alpha follows these; nothing in code holds them. Add asks Alpha; a double-click changes one.`
          : 'How you asked things to be done from now on. Alpha follows these; nothing in code holds them. Say “from now on…” to Alpha to add one. Add asks Alpha; a double-click changes one.'
      }
      items={lines}
      keyOf={(l) => l.id}
      wordsOf={(l) => l.words}
      subOf={(l) => `Alpha follows this · ${l.heading ? `${l.heading}, ` : ''}${FOR[l.for]}`}
      lead={() => (
        <Tile>
          <BookmarkCheck className="size-4" />
        </Tile>
      )}
      addLabel="Add a way of working"
      onAdd={() => startAsk(addWith)}
      onEdit={(l, words) => after(api.post(`/api/how/${l.id}`, { words }))}
      remove={{
        title: 'Forget this?',
        yes: 'Forget it',
        done: 'Forgotten.',
        what: (l) => `Alpha stops doing it from now on: “${l.words}”.`,
        run: (l) => after(api.post(`/api/rules/${l.id}/remove`)),
        undo: (l) => void api.post(`/api/rules/${l.id}/back`).then(load),
      }}
    />
  )
}
