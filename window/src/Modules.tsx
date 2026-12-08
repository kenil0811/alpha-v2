// What a module page says about where a module came from and when something ran. Modules are in the
// rail, each with its Setup; installing one is New module's. The core calls a module's package a
// kit; a person never reads that word.
import type { WorkingModuleView } from '@alpha/core/api'
import { Package } from 'lucide-react'
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { api, Problem, wordsOf } from './api.ts'
import { dateWords } from './time.ts'
import { Button } from './ui/button.tsx'
import { Field } from './ui/field.tsx'
import { List, Row, Tile } from './ui/list.tsx'
import { Section } from './ui/section.tsx'

export function when(at: string | null): string {
  if (!at) return 'not yet'
  return dateWords(at, 'day-clock')
}

// Where a module came from: made here, Alpha's own, or imported (when, whether its pack was signed,
// its version and maintainer).
export function originWords(
  from: {
    name: string
    version: string
    maintainer?: { name: string } | null
    core?: boolean
    changes?: number
    imported?: string
    signed?: boolean | null
  } | null,
): string {
  if (!from) return 'Made here'
  if (from.core) return `Alpha’s own, version ${from.version}`
  const came = from.imported
    ? `Imported ${dateWords(from.imported, 'day-year')}${from.signed === true ? ', signed' : from.signed === false ? ', not signed' : ''} · `
    : ''
  const by = from.maintainer ? `, maintained by ${from.maintainer.name}` : ''
  const unseen = from.changes
    ? ` · ${from.changes} ${from.changes === 1 ? 'change of yours' : 'of your changes'} its maker hasn’t seen`
    : ''
  return `${came}version ${from.version}${by}${unseen}`
}

const automationWords = (m: WorkingModuleView): string => {
  if (!m.automations.length) return ''
  const on = m.automations.filter((a) => a.state === 'on').length
  const all = m.automations.length
  return ` · ${all === 1 ? 'one automation' : `${all} automations`}, ${
    on === all ? (on === 1 ? 'on' : 'all on') : on ? `${on} on` : 'paused'
  }`
}
