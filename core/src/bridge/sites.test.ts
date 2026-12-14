// Where a person signs in to a site on a hosted Alpha: what comes first, and what is said when
// their computer is there but not ready.
import { generateKeyPairSync } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { BrowserEngine } from '@alpha/connector-sdk'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { World } from '../world/world.ts'
import { computerFirst, signInPlace } from './sites.ts'

let home: string
let world: World
beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-sites-'))
  world = await World.open(join(home, 'tenants', 't_test'))
})
afterEach(() => {
  world.close()
  rmSync(home, { recursive: true, force: true })
})

// none of the person's sites has moved to their computer by failing here
const mine = { moved: () => false } as unknown as BrowserEngine

it('asks for a computer first only of a person who has none connected, off or on', () => {
  const user = world.owner('Kenil')
  const ctx = { actor: { kind: 'person' as const, id: user.id }, user: user.id }
  const first = (site: string, hosted = true, of = user.id) =>
    computerFirst(world, mine, of, site, hosted)
  expect(first('linkedin.com')).toBe(true)
  expect(signInPlace(world, mine, user.id, 'linkedin.com', true)).toMatchObject({
    refused: expect.stringMatching(/connect the computer/),
  })
  const key = generateKeyPairSync('ed25519').publicKey.export({ type: 'spki', format: 'pem' })
  const pc = world.computers.pair(world.computers.link(user.id).code, {
    publicKey: String(key),
    name: 'Test Mac',
    platform: 'darwin',
  })
  // connected, though off now: signing in says so, and never asks to connect it again
  expect(first('linkedin.com')).toBe(false)
  expect(signInPlace(world, mine, user.id, 'linkedin.com', true)).toEqual({
    refused: 'Test Mac is off now: turn it on, then sign in to linkedin.com again.',
  })
  // another person's computer is not theirs; a site a server may open, or a Mac's own Alpha, needs none
  expect(first('linkedin.com', true, 'u_other')).toBe(true)
  expect(first('example.com')).toBe(false)
  expect(first('linkedin.com', false)).toBe(false)
  world.computers.remove(pc.id, ctx)
  expect(first('linkedin.com')).toBe(true)
})
