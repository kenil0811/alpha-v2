// A picture of a draft's page (the core plan, B3): the draft made in a world of its own, as a try
// makes it, with the rows it ships and the made-up rows the builder gives, and the page drawn there
// as the person will see it. The picture is kept by its hash and noted by its build, so Ready
// shows the newest of each page before anything is in the person's Alpha.
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pagesOf, previewRow, printPage } from '../pages/pages.ts'
import { all } from '../world/db.ts'
import { Refused } from '../world/kinds.ts'
import { World } from '../world/world.ts'
import { builtFrom, draftDir, draftManifest, hasDraft, landShipped } from './build-draft.ts'
import { seed } from './seed.ts'
import { buildTogether, stageDraft } from './trial.ts'

type Rows = Record<string, Record<string, unknown>[]>

export async function lookAtDraft(
  real: World,
  draft: { task: string; dir: string },
  page: string,
  opts: { browsers: string; rows?: Rows | undefined; row?: string | undefined },
  by: { user: string; turn: string | null },
): Promise<{ png: Buffer; picture: string; on: string | null }> {
  if (typeof draftManifest(draft.dir) === 'string')
    throw new Refused(
      'The draft’s module.yaml is not right yet, so its page cannot be drawn: run the build tool’s check and fix what it says.',
    )
  const name = page.replace(/^pages\//, '').replace(/\.html$/, '')
  if (!existsSync(join(draft.dir, 'pages', `${name}.html`)))
    throw new Refused(`The draft has no page called ${name}: write pages/${name}.html first.`)
  const root = mkdtempSync(join(tmpdir(), 'alpha-draft-look-'))
  let world: World | null = null
  try {
    const { order, dir } = stageDraft(real, draft.dir, root)
    world = await World.open(join(root, 'home', 'tenants', 't_look'))
    const own = await buildTogether(world, order, dir)
    landShipped(world, own, dir, Object.keys(opts.rows ?? {}))
    seed(world, opts.rows ?? {})
    if (!pagesOf(own).some((p) => p.name === name))
      throw new Refused(`${name} is not one of the draft's pages as the page rules read it.`)
    // a tab's or a record's page is drawn on a row: the one asked for, else the first it shows on
    const record = previewRow(world, own, name, opts.row)
    const png = await printPage(world, own, name, {
      browsers: opts.browsers,
      as: 'png',
      ...(record ? { record } : {}),
    })
    const on = record ? world.records.get(record) : undefined
    const picture = real.files.keepPicture(png)
    const title = pagesOf(own).find((p) => p.name === name)?.title ?? name
    real.line({
      actor: { kind: 'alpha' },
      kind: 'pictured',
      words: `Looked at the page ${title} of its draft, drawn on made-up rows.`,
      data: { build: draft.task, page: name, title, picture },
      user: by.user,
      turn: by.turn,
    })
    return {
      png,
      picture,
      on: on ? world.rowName(on.table, on.record.values) || 'a row' : null,
    }
  } finally {
    world?.close()
    rmSync(root, { recursive: true, force: true })
  }
}

// The newest picture of each page a build looked at in its draft, by the page's name, with the
// title the person will see it under.
export function picturesOf(
  world: World,
  task: string,
): { page: string; title: string; picture: string }[] {
  const seen = new Map<string, { title: string; picture: string }>()
  for (const l of all<{ data: string }>(
    world.db,
    "SELECT data FROM journal WHERE kind = 'pictured' AND json_extract(data, '$.build') = ? ORDER BY id",
    task,
  )) {
    const d = JSON.parse(l.data) as { page?: string; title?: string; picture?: string }
    if (d.page && d.picture)
      seen.set(d.page, { title: d.title ?? d.page.replaceAll('-', ' '), picture: d.picture })
  }
  // the title as the page has it now, in the draft or in the module the build made
  const made = builtFrom(world, task)
  const dir = hasDraft(world, task)
    ? draftDir(world, task)
    : made
      ? world.shape.module(made)?.dir
      : undefined
  const titles = new Map((dir ? pagesOf({ dir }) : []).map((p) => [p.name, p.title]))
  return [...seen].map(([page, p]) => ({ page, ...p, title: titles.get(page) ?? p.title }))
}
