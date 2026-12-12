// A module sent as a file (.alphakit), brought in on New module (the 8 Dec plan, calls 12 and 13;
// fewer words on Kenil's look): the core first looks at the pack. A signed pack, or one already
// here, goes straight in; any other opens one pop-up: Import it to Alpha, or Update it to its
// version, with what it is in its own description. Import or Cancel. A refusal is said where New
// module says things.
import type { PackLookView } from '@alpha/core/api'
import { Download } from 'lucide-react'
import { useState } from 'react'
import { api, Problem } from './api.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Button } from './ui/button.tsx'
import { Dialog } from './ui/dialog.tsx'

type Said = { words: string } | { problem: string }

// Brings a pack in: looks first, then installs or asks. Returns what to say on the page.
export function useImportPack(onSaid: (said: Said) => void) {
  const [asking, setAsking] = useState<{ file: File; look: PackLookView } | null>(null)
  const install = (file: File) =>
    api.uploadTo<{ words: string }>('/api/kits/pack', file).then(
      (out) => onSaid({ words: out.words }),
      (e) =>
        onSaid({ problem: e instanceof Problem ? e.message : `${file.name} was not installed.` }),
    )
  const bring = async (file: File) => {
    const look = await api
      .uploadTo<PackLookView>('/api/kits/pack/look', file)
      .catch((e) =>
        onSaid({ problem: e instanceof Problem ? e.message : `${file.name} was not read.` }),
      )
    if (!look) return
    if (look.refused) onSaid({ problem: look.refused })
    else if (look.signed || look.same) await install(file)
    else setAsking({ file, look })
  }
  const dialog = (
    <PackDialog
      asking={asking}
      onInstall={async (file) => {
        await install(file)
        setAsking(null)
      }}
      onClose={() => setAsking(null)}
    />
  )
  return { bring, dialog }
}

function PackDialog({
  asking,
  onInstall,
  onClose,
}: {
  asking: { file: File; look: PackLookView } | null
  onInstall: (file: File) => Promise<void>
  onClose: () => void
}) {
  const { busy, problem, act } = useAct()
  const look = asking?.look
  return (
    <Dialog
      open={!!asking}
      title={
        !look
          ? ''
          : look.there
            ? `Update ${look.name} to ${look.version}`
            : `Import ${look.name} to Alpha`
      }
      cross="Cancel"
      onClose={onClose}
      actions={
        asking && (
          <Button variant="primary" busy={busy} onClick={() => act(() => onInstall(asking.file))}>
            <Download className="size-3.5" />
            {look?.there ? 'Update' : 'Import'}
          </Button>
        )
      }
    >
      {look && (
        <div className="flex flex-col gap-4">
          {look.about && <p className="text-ink-2">{look.about}</p>}
          {look.keeps.length > 0 && (
            <p className="text-ink-2">Starts keeping: {look.keeps.join('; ')}.</p>
          )}
          <Refusal words={problem} />
        </div>
      )}
    </Dialog>
  )
}
