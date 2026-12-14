import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { z } from 'zod'
import {
  agentName,
  automations,
  setAutomationState,
  shownAutomations,
  whenWords,
} from '../../modules/automations.ts'
import { checkWords, runChecks } from '../../modules/checks.ts'
import { exportLook, exportModule } from '../../modules/export.ts'
import {
  install,
  installedKits,
  takeBack,
  unseenChanges,
  update,
  yours,
} from '../../modules/kits/index.ts'
import { packLook } from '../../modules/pack-look.ts'
import { installPack } from '../../modules/packs.ts'
import { startsOn } from '../../modules/runs/becomes.ts'
import { waitsOf } from '../../modules/runs/waits.ts'
import { startKeeping } from '../../modules/starts-keeping.ts'
import { FOLDERS } from '../../signing.ts'
import { Refused } from '../../world/kinds.ts'
import type { Ctx } from '../ctx.ts'
import type { ExportView, PackLookView, WorkingModuleView, YoursView } from '../types.ts'

export function registerKits(ctx: Ctx): void {
  const { app, world, engine, user, person, live, options } = ctx
  const developer = () => options.data?.install().developer ?? false
  // installing a pack is the owner's (rule M7), until rule M6's setting is built
  const owner = () => {
    if (user.role !== 'owner') throw new Refused('Only the owner can install a module.')
  }
  const { needsOf } = ctx.views

  // Kits and automations: what each module does on its own.
  app.get('/api/working', async (): Promise<WorkingModuleView[]> => working())
  function working(): WorkingModuleView[] {
    const kits = new Map(installedKits(world).map((k) => [k.module, k]))
    const running = new Set(
      (engine.hands?.runner.runs(200) ?? [])
        .filter((r) => r.state === 'running')
        .map((r) => r.automation),
    )
    return world.shape.modules().map((m) => {
      const k = kits.get(m.id)
      return {
        id: m.id,
        name: m.name,
        kit: k
          ? {
              name: k.kit,
              version: k.version,
              source: k.source,
              api: k.api,
              maintainer: k.maintainer,
              core: k.core,
              changes: k.maintainer ? unseenChanges(world, m.id) : 0,
            }
          : null,
        automations: shownAutomations(world, m.id).map((a) => ({
          id: a.id,
          name: a.name,
          state: a.state,
          description: a.description,
          needs: needsOf(m, a),
          when: whenWords(a.trigger),
          lastRunAt: a.lastRunAt,
          running: running.has(a.id),
          wakes: a.agent ? { id: a.agent, name: agentName(world, a.agent) } : null,
        })),
      }
    })
  }

  // A kit is installed from a folder on this Mac, or updated from one by the ownership rule.
  app.post('/api/kits', async (req) => {
    owner()
    const { folder } = z.object({ folder: z.string().trim().min(1) }).parse(req.body)
    if (!developer()) throw new Refused(FOLDERS)
    const m = await install(world, folder, {
      actor: { kind: 'person', id: user.id },
      user: user.id,
    })
    void startKeeping(engine.connectors, world, m, { actor: person, user: user.id }).then(
      live,
      live,
    )
    engine.events.emit('event', { type: 'lines', user: user.id })
    return { module: m.id }
  })

  // A pack sent as a file, held only while it is read
  const withPack = async <T>(
    req: { headers: Record<string, unknown>; body: unknown },
    then: (file: string) => Promise<T>,
  ) => {
    const name = decodeURIComponent(String(req.headers['x-file-name'] ?? 'kit.alphakit'))
    const dir = mkdtempSync(join(tmpdir(), 'alpha-kit-'))
    try {
      const file = join(dir, name.replace(/[^\w.-]/g, '_'))
      writeFileSync(file, req.body as Buffer)
      return await then(file)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }

  // What a pack is, for the pop-up before Import; nothing of it is kept.
  app.post(
    '/api/kits/pack/look',
    async (req): Promise<PackLookView> =>
      withPack(req, async (file) => {
        const look = packLook(world, file, engine.connectors)
        if (user.role !== 'owner' && !look.refused)
          return { ...look, refused: 'Only the owner can install a module.' }
        return look
      }),
  )

  // A kit pack sent as a file: kept unpacked in Alpha's folder, then installed, or its kit updated;
  // its checks run there once it is in, and what they found said with it.
  app.post('/api/kits/pack', async (req) => {
    owner()
    return withPack(req, async (file) => {
      const handed: string[] = []
      const done = await installPack(
        world,
        file,
        join(world.paths.dir, '..', '..', 'kits'),
        { actor: person, user: user.id },
        { developer: developer() },
        handed,
      )
      for (const t of handed) engine.tasks.give(user, t)
      const m = world.shape.module(done.module)
      const ran =
        m && done.changed ? await runChecks(world, m, { user: user.id, after: 'it came in' }) : null
      if (m)
        void startKeeping(engine.connectors, world, m, { actor: person, user: user.id }).then(
          live,
          live,
        )
      live()
      const n = ran ? ran.passed.length + ran.failed.length : 0
      const checks =
        !ran || !n
          ? ''
          : ran.failed.length
            ? ` ${ran.failed.length} of its ${n} checks fail${ran.failed.length === 1 ? 's' : ''}: ${ran.failed.map((f) => checkWords(f.name)).join(', ')}.`
            : ` Its ${n === 1 ? 'check passes' : `${n} checks pass`}.`
      return { words: `${done.words}${checks}`, module: done.module }
    })
  })

  app.post('/api/kits/:module/update', async (req) => {
    owner()
    const { module } = z.object({ module: z.string() }).parse(req.params)
    const { folder } = z.object({ folder: z.string().trim().optional() }).parse(req.body ?? {})
    const m = world.shape.module(module)
    const k = installedKits(world).find((x) => x.module === m?.id)
    if (!m || !k) throw new Refused('That module did not come from a kit.')
    // an update from a folder is the developer's: a pack updates through installing it
    if (!developer()) throw new Refused(FOLDERS)
    const report = await update(world, m.name, folder || k.source, {
      actor: { kind: 'person', id: user.id },
      user: user.id,
    })
    // a kit agent's earlier instructions, for the Chief of staff to keep as its How to work
    for (const t of report.tasks) engine.tasks.give(user, t)
    engine.events.emit('event', { type: 'lines', user: user.id })
    return report
  })

  // A module leaves as a file the browser saves (the 8 Dec plan, step 1): what it would send, for
  // its pop-up, then each file, made here and sent, nothing left behind. Anyone signed in may
  // export (call 10); each export is a line in Logs.
  app.get('/api/modules/:id/export', async (req): Promise<ExportView> => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    return exportLook(world, id)
  })
  app.post('/api/modules/:id/export', async (req, reply) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const { setup } = z.object({ setup: z.boolean().default(false) }).parse(req.body ?? {})
    const out = exportModule(world, id, setup, { actor: person, user: user.id })
    live()
    return reply
      .type('application/octet-stream')
      .header('content-disposition', `attachment; filename="${out.file}"`)
      .send(out.bytes)
  })

  // What of a kit is the person's now, and the kit's version of one thing back.
  app.get('/api/kits/:module/yours', async (req): Promise<YoursView> => {
    const { module } = z.object({ module: z.string() }).parse(req.params)
    return yours(world, module)
  })
  app.post('/api/kits/:module/yours/back', async (req) => {
    const { module } = z.object({ module: z.string() }).parse(req.params)
    const what = z
      .union([
        z.object({ kind: z.literal('file'), path: z.string() }),
        z.object({ kind: z.literal('row'), table: z.string(), key: z.string() }),
        z.object({ kind: z.literal('view'), table: z.string(), name: z.string() }),
      ])
      .parse(req.body)
    const words = await takeBack(world, module, what, { actor: person, user: user.id })
    live()
    return { words }
  })
  // a field the kit no longer uses, removed with its values, by the person
  app.post('/api/kits/:module/fields/remove', async (req) => {
    const { module } = z.object({ module: z.string() }).parse(req.params)
    const { table, field } = z.object({ table: z.string(), field: z.string() }).parse(req.body)
    const t = world.shape.table(table)
    if (!t || t.module.id !== module) throw new Refused('That table is not there.')
    world.shape.removeHiddenField(t.id, field, { actor: person, user: user.id })
    live()
    return { ok: true }
  })

  app.post('/api/automations/:id', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const { state } = z.object({ state: z.enum(['on', 'paused']) }).parse(req.body)
    setAutomationState(world, id, state, user.id)
    engine.events.emit('event', { type: 'lines', user: user.id })
    return { ok: true }
  })

  // Every automation of a module on, or paused, at once (a kit's readers start paused).
  app.post('/api/modules/:id/automations', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const { state } = z.object({ state: z.enum(['on', 'paused']) }).parse(req.body)
    const m = world.shape.module(id)
    if (!m) throw new Refused('That module is not there.')
    const list = automations(world, m.id)
    for (const a of list) setAutomationState(world, a.id, state, user.id)
    engine.events.emit('event', { type: 'lines', user: user.id })
    return { changed: list.length }
  })

  // Run an automation now; its outcome reaches Activity, not this answer.
  app.post('/api/automations/:id/run', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    // a row's button: the run gets that row ({ id, table }) as input.row
    // words: what the person asked for as they pressed it (a button with words), waited for, so the
    // screen says when it is done and how it went
    const { row, words } = z
      .object({ row: z.string().optional(), words: z.string().trim().min(1).max(4_000).optional() })
      .parse(req.body ?? {})
    const runner = engine.hands?.runner
    const a = automations(world).find((x) => x.id === id)
    if (!runner || !a) throw new Refused('That automation is not there.', 'gone')
    const on = row ? world.records.get(row) : null
    if (row && !on) throw new Refused('That row is not there.', 'gone')
    if (on && on.table.module.id !== a.module && !startsOn(world, a, on.table.id))
      throw new Refused('That automation is not on this row’s table.')
    // the person asked for it now: a paused automation runs this once; a busy one says so at once,
    // beside the button, and the run goes on behind
    runner.refuseRun(a, { asked: true })
    const run = runner.runAutomation(
      a,
      { user: user.id, turn: null },
      {
        ...(on ? { row: { id: on.record.id, table: on.table.name } } : {}),
        ...(words ? { words } : {}),
      },
      { asked: true },
    )
    if (words) {
      const out = await run
      if (out.state !== 'ok') throw new Refused(out.words)
      // what its script gave back for the person to have (an answer written again)
      const value = (out.result as { value?: unknown } | null)?.value
      return { ok: true, words: out.words, ...(value === undefined ? {} : { value }) }
    }
    void run.catch(() => undefined)
    return { ok: true }
  })

  // Run a workflow again from the step its last run stopped at (rules W6), from that step's panel:
  // the card that offered the same is answered so too.
  app.post('/api/automations/:id/again', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const runner = engine.hands?.runner
    const a = automations(world).find((x) => x.id === id)
    if (!runner || !a) throw new Refused('That workflow is not there.', 'gone')
    runner.refuseRun(a, { asked: true })
    // the card is read from the world, so it is answered after a restart too
    const waits = waitsOf(world, a.id)
    const card = waits?.on === 'answer' ? world.cards.get(waits.card) : undefined
    if (card?.state === 'waiting' && card.options[0])
      world.cards.answer(card.id, card.options[0], person)
    void runner.retry(a.id, { user: user.id, turn: null }).catch(() => undefined)
    live()
    return { ok: true }
  })
}
