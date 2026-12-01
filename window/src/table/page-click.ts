// A row ⌘-clicked or Ctrl-clicked opens its whole page, not the panel beside the table (Kenil,
// 1 Dec). The table's ways to open a row (a cell, a card, a calendar entry) all go through one
// opener, which asks here whether the click that led to it held the key. On a Mac, Ctrl-click is
// the right-click: the row's menu asks here too, and the page opens in place of the menu.
import { openLink } from '../opened.ts'

let toPage = false
let ctrlPrimary = false
if (typeof document !== 'undefined') {
  document.addEventListener(
    'pointerdown',
    (e) => {
      ctrlPrimary = e.button === 0 && e.ctrlKey
    },
    true,
  )
  document.addEventListener(
    'click',
    (e) => {
      toPage = e.metaKey || e.ctrlKey
    },
    true,
  )
}

const page = (id: string) => openLink(`#/row/${id}`, { metaKey: true, ctrlKey: false })

// From the row's opener: true when it went to the row's page instead.
export function openedAsPage(id: string): boolean {
  if (!toPage) return false
  toPage = false
  page(id)
  return true
}

// From a row's right-click: a Mac's Ctrl-click opens its page; a real right-click its menu.
export function menuAsPage(id: string): boolean {
  if (!ctrlPrimary) return false
  ctrlPrimary = false
  page(id)
  return true
}
