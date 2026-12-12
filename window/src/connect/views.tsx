// What Settings › Connections and the panel beside it are drawn from, read from the core again
// whenever the world changes, and the one pop-up that connects or signs in again from either.
import type { AccountsView, ComputersView, ConnectorsView, Me, SiteView } from '@alpha/core/api'
import { type ReactNode, useCallback, useEffect, useState } from 'react'
import { api, wordsOf } from '../api.ts'
import type { Views } from './apps.ts'
import { type Asked, ConnectApp } from './ConnectApp.tsx'

export function useConnections(version: number): {
  views: Views | null
  failed: string | null
  again: () => void
} {
  const [views, setViews] = useState<Views | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const again = useCallback(() => {
    const none = () => null
    Promise.all([
      api.get<ConnectorsView>('/api/connectors'),
      api.get<AccountsView>('/api/connect/accounts').catch(none),
      api.get<ComputersView>('/api/computers').catch(none),
      api.get<SiteView[]>('/api/sites').catch(none),
      api.get<Me>('/api/me').catch(none),
    ]).then(
      ([connectors, accounts, computers, sites, me]) => {
        setFailed(null)
        setViews({
          connectors,
          accounts,
          computers,
          sites: sites ?? [],
          owner: me?.user.role !== 'member',
        })
      },
      (err) => setFailed(wordsOf(err)),
    )
  }, [])
  useEffect(() => {
    if (version >= 0) again()
  }, [again, version])
  return { views, failed, again }
}

// The pop-up, where something asks for it: each ask is one of its own, with nothing left in it of
// the one before.
export function useAsk(
  views: Views | null,
  again: () => void,
): { ask: (asked: Asked) => void; shown: ReactNode } {
  const [asked, setAsked] = useState<{ asked: Asked; n: number } | null>(null)
  const ask = useCallback((a: Asked) => setAsked((was) => ({ asked: a, n: (was?.n ?? 0) + 1 })), [])
  const shown = asked && views && (
    <ConnectApp
      key={asked.n}
      asked={asked.asked}
      views={views}
      onAsk={ask}
      onChange={again}
      onClose={() => {
        setAsked(null)
        again()
      }}
    />
  )
  return { ask, shown }
}
