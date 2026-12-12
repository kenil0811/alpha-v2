import { useState } from 'react'
import { api } from './api.ts'
import { LiveSignIn } from './LiveSignIn.tsx'

// Signing in to a site in Alpha's browser, as a run's Sign in card does: your own Chrome on a Mac,
// a computer of yours through the Bridge, or the live picture of the server's browser. What it
// shows while the person signs in; in Settings › Connections' dialog and on Set up Alpha's Apps you
// use.
export function useSiteSignIn(onDone: () => void) {
  const [live, setLive] = useState<{ card: string; site: string } | null>(null)
  // a sign-in window open: in Chrome on this Mac, or on a computer of yours (the Bridge)
  const [opened, setOpened] = useState<{ site: string; on: string | null } | null>(null)
  const signIn = async (url: string) => {
    const { card, site } = await api.post<{ card: string; site: string }>('/api/sites/sign-in', {
      url,
    })
    const r = await api.post<{ live?: boolean; on?: string }>(`/api/cards/${card}/sign-in`)
    if (r.live) setLive({ card, site })
    else setOpened({ site, on: r.on ?? null })
    return site
  }
  const shown = (
    <>
      {opened && (
        <p className="text-ink-3 text-sm">
          {opened.on
            ? `${opened.site} opened in its own Chrome window on ${opened.on}: sign in there, then quit that Chrome (⌘Q on a Mac; on Windows, close its window).`
            : `${opened.site} opened in its own window of Google Chrome: sign in there, then quit that Chrome (⌘Q).`}
        </p>
      )}
      {live && (
        <LiveSignIn
          card={live.card}
          site={live.site}
          onClose={() => {
            setLive(null)
            onDone()
          }}
        />
      )}
    </>
  )
  return { signIn, shown }
}
