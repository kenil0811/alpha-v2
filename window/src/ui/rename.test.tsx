// A page's title changed where it shows: a double-click edits it (its words are a value), Rename on
// its right-click menu too, and it is plain words where nothing renames it.
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PageTitle } from './rename.tsx'

const TIP = 'Double-click to change it'

describe('a page’s title', () => {
  it('says a double-click renames it where it can be renamed, and is reached by keyboard', () => {
    const html = renderToString(<PageTitle name="Purchases" rename={async () => {}} />)
    expect(html).toContain('Purchases')
    expect(html).toContain(`data-tip="${TIP}"`)
    expect(html).toContain('<button type="button"')
  })

  it('is only words where nothing renames it', () => {
    const html = renderToString(<PageTitle name="Settings" rename={null} />)
    expect(html).toContain('Settings')
    expect(html).not.toContain(TIP)
    expect(html).not.toContain('<button')
  })
})
