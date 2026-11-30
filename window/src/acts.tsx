// Every act the window offers, with its one word and its one icon (ui-rules L51). A button, a menu
// line or a card says an act only so: look.test fails on another icon beside an act's word, and on
// an act that must show its word (it leaves the firm or can't be undone) drawn as an icon alone.
// Acts that share an icon say their own word (Retry, Sync, Regenerate). The parts page (#/parts)
// shows them all, so anyone can look one up.
import {
  Check,
  Copy,
  CopyPlus,
  Eye,
  EyeOff,
  FileDown,
  FileUp,
  KeyRound,
  Link,
  LogOut,
  type LucideIcon,
  MessageSquare,
  PanelRightOpen,
  Pause,
  PencilLine,
  PinOff,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Trash2,
  Undo2,
  Unplug,
  X,
} from 'lucide-react'

export interface Act {
  word: string
  icon: string | null // its lucide name, as the code writes it; none: it is a word alone
  Icon: LucideIcon | null
  worded?: true // always shows its word, never an icon alone
}

const act = (word: string, Icon: LucideIcon | null, icon: string | null, worded?: true): Act => ({
  word,
  icon,
  Icon,
  ...(worded ? { worded } : {}),
})

export const ACTS: Act[] = [
  act('Add', Plus, 'Plus'),
  act('Delete', Trash2, 'Trash2', true),
  act('Cancel', X, 'X'),
  act('Close', X, 'X'),
  act('Rename', PencilLine, 'PencilLine'),
  act('Edit', PencilLine, 'PencilLine'),
  act('Update value', PencilLine, 'PencilLine'),
  act('Undo', Undo2, 'Undo2'),
  act('Restore', RotateCcw, 'RotateCcw'),
  act('Retry', RefreshCw, 'RefreshCw'),
  act('Sync', RefreshCw, 'RefreshCw'),
  act('Regenerate', RefreshCw, 'RefreshCw'),
  act('Run now', Play, 'Play'),
  act('Send', Send, 'Send', true),
  act('Approve', Check, 'Check'),
  act('Ask about this', MessageSquare, 'MessageSquare'),
  act('Open conversation', MessageSquare, 'MessageSquare'),
  act('Open', PanelRightOpen, 'PanelRightOpen'),
  act('Duplicate', CopyPlus, 'CopyPlus'),
  act('Copy', Copy, 'Copy'),
  act('Copy link', Link, 'Link'),
  act('Export', FileDown, 'FileDown'),
  act('Import', FileUp, 'FileUp'),
  act('Show', Eye, 'Eye'),
  act('Hide', EyeOff, 'EyeOff'),
  act('Unpin', PinOff, 'PinOff'),
  act('Pause', Pause, 'Pause'),
  act('Sign in', KeyRound, 'KeyRound'),
  act('Sign out', LogOut, 'LogOut'),
  act('Disconnect', Unplug, 'Unplug', true),
  act('Continue', null, null),
  act('Done', null, null),
]

// The acts as the parts page shows them: each icon with its word, the always-worded ones marked.
export function ActList() {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-x-4 gap-y-1.5">
      {ACTS.map(({ word, Icon, worded }) => (
        <li key={word} className="flex items-center gap-2 text-ink text-md">
          {Icon ? <Icon className="size-3.5 shrink-0 text-ink-3" /> : <span className="size-3.5" />}
          {word}
          {worded && <span className="text-ink-3 text-sm">always worded</span>}
        </li>
      ))}
    </ul>
  )
}
