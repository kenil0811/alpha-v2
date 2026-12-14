// Modules inside modules: the tree the rail, Home, the bar and the lens read from the
// flat list the core gives, each module naming the one it sits inside.
import type { ModuleSummary, TabsKept } from '@alpha/core/api'
import { inBar, NO_TABS } from './ui/tab-order.ts'

type Placed = Pick<ModuleSummary, 'id' | 'name' | 'parent'>

// The modules at the top: those inside none, or inside one the window does not show.
export function tops<M extends Placed>(modules: M[]): M[] {
  return modules.filter((m) => !m.parent || !modules.some((p) => p.id === m.parent))
}

export function childrenOf<M extends Placed>(modules: M[], id: string): M[] {
  return modules.filter((m) => m.parent === id)
}

// A module and every module inside it, at any depth.
export function inside(modules: Placed[], id: string): string[] {
  const out = [id]
  for (let i = 0; i < out.length; i++)
    for (const m of modules) if (m.parent === out[i] && !out.includes(m.id)) out.push(m.id)
  return out
}

// The modules a module sits inside, outermost first.
export function ancestors<M extends Placed>(modules: M[], id: string): M[] {
  const out: M[] = []
  let at = modules.find((m) => m.id === id)?.parent
  while (at && !out.some((m) => m.id === at)) {
    const p = modules.find((m) => m.id === at)
    if (!p) break
    out.unshift(p)
    at = p.parent
  }
  return out
}

// The tree in reading order, each module with how deep it sits.
export function flat<M extends Placed>(modules: M[]): { module: M; depth: number }[] {
  const out: { module: M; depth: number }[] = []
  const walk = (m: M, depth: number) => {
    out.push({ module: m, depth })
    for (const c of childrenOf(modules, m.id)) walk(c, depth + 1)
  }
  for (const m of tops(modules)) walk(m, 0)
  return out
}

// The first of a module's own tabs, as the person sees them: its pages before its tables, the front
// one first, then the tables of its bar in their order (ui/tab-order.ts), never one they hid.
export interface Tabbed {
  pages: { name: string; front: boolean; record?: string | null }[]
  tables: { id: string; place: string; tab?: boolean }[]
}
export function firstTab(
  m: Tabbed,
  kept: TabsKept = NO_TABS,
): { kind: 'page'; name: string } | { kind: 'table'; id: string } | null {
  const pages = m.pages.filter((p) => !p.record)
  const page = pages.find((p) => p.front) ?? pages[0]
  if (page) return { kind: 'page', name: page.name }
  const rank = (id: string) => (kept.order.indexOf(id) + 1 || kept.order.length + 1) - 1
  const main = m.tables.filter((t) => t.place === 'main')
  const others = m.tables.filter((t) => t.place !== 'main')
  const [first] = [...main, ...others]
    .filter((t) => inBar(t as Parameters<typeof inBar>[0], kept))
    .sort((a, b) => rank(a.id) - rank(b.id))
  return first ? { kind: 'table', id: first.id } : null
}

// Where a module opens, as its own screen would send it: the Overview of the modules inside it, else
// the first of its tabs (Kenil, 14 Dec), People where people live in it, else Setup. The rail links
// there straight, so opening a module is one load, not a stop on the way.
export function landingOf(
  modules: { id: string; parent: string | null }[],
  m: { id: string; people: boolean } & Tabbed,
  kept?: TabsKept,
): string {
  if (modules.some((x) => x.parent === m.id)) return `#/module/${m.id}/overview`
  const first = firstTab(m, kept)
  if (first?.kind === 'page') return `#/module/${m.id}/page/${first.name}`
  if (first) return m.people ? '#/people' : `#/table/${first.id}`
  return `#/module/${m.id}/setup`
}
