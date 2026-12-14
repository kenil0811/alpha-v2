// A tab Alpha draws itself on a row (the kit format's A tab Alpha draws; ui-rules R14): a document with
// a box to ask for a change of it, the answers a form takes with the workflow's yes at the foot, or what
// was written about the row with the notes kept on it.
import type { DrawnView, RowTab } from '@alpha/core/api'
import { Failed, useLoad } from '../ui/failed.tsx'
import { Waiting } from '../ui/waiting.tsx'
import { Answers } from './Answers.tsx'
import { Brief } from './Brief.tsx'
import { Document } from './Document.tsx'
import { Questions } from './Questions.tsx'
import { Thread } from './Thread.tsx'

export function DrawnTab({
  row,
  tab,
  name,
  version,
  flow = false,
}: {
  row: string
  tab: RowTab
  name: string // the row's, for what a press says
  version: number
  flow?: boolean // a step of the row's flow (R16), whose own foot goes on and sends
}) {
  const { data, failed, retry } = useLoad<DrawnView>(
    `/api/rows/${row}/drawn?tab=${encodeURIComponent(tab.id ?? '')}`,
    version,
  )
  if (failed && !data) return <Failed words={failed} onRetry={retry} />
  if (!data) return <Waiting />
  const at = `/api/rows/${row}/drawn/default`
  if (data.as === 'brief') return <Brief view={data} />
  if (flow && data.as === 'answers')
    return <Questions view={data} at={at} tab={tab.id ?? ''} onChange={retry} />
  return data.as === 'document' ? (
    <Document view={data} row={row} onChange={retry} />
  ) : data.as === 'thread' ? (
    <Thread view={data} row={row} />
  ) : (
    <Answers view={data} name={name} at={at} tab={tab.id ?? ''} onChange={retry} />
  )
}
