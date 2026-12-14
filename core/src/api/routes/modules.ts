import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { skillsOf } from '../../engine/context.ts'
import { agentName, automations, shownAutomations, whenWords } from '../../modules/automations.ts'
import { checksOf, runChecks } from '../../modules/checks.ts'
import { installedKits, unseenChanges } from '../../modules/kits/index.ts'
import { deleteModule } from '../../modules/remove.ts'
import { moduleNetwork } from '../../modules/runs/index.ts'
import { scriptsOf } from '../../modules/scripts.ts'
import { componentsOf } from '../../pages/components.ts'
import { pageAnswer, pageDocument, pageRecord, pagesFor, printPage } from '../../pages/pages.ts'
import { Refused } from '../../world/kinds.ts'
import { readersOf, readsOf } from '../../world/reads.ts'
import { businessCase, setBusinessCase } from '../../world/shape/manifest.ts'
import { drawingOf } from '../../world/tabs/results.ts'
import { askSteps } from '../ask-steps.ts'
import type { Ctx } from '../ctx.ts'
import type { ModuleSummary, ModuleView } from '../types.ts'
import { listed, livesPeople, tableSummary } from '../views.ts'

export function registerModules(ctx: Ctx): void {
  const { app, world, engine, user, options } = ctx
  const { needsOf, summaries } = ctx.views

  app.get('/api/modules', async (): Promise<ModuleSummary[]> => summaries())

  // A module inside another, or at the top level: the person's word, kept over a kit's.
  app.post('/api/modules/:id/place', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const { within } = z.object({ within: z.string().nullable() }).parse(req.body)
    const m = world.shape.place(id, within, {
      actor: { kind: 'person', id: user.id },
      user: user.id,
    })
    engine.events.emit('event', { type: 'lines', user: user.id })
    return { id: m.id, parent: m.parent }
  })

  // Run now: a module's checks, each in a world of its own on its recorded answers (rules D21)
  app.post('/api/modules/:id/checks', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const m = world.shape.module(id)
    if (!m) throw new Refused('That module is not there.')
    const r = await runChecks(world, m, { user: user.id, after: 'Run now' })
    engine.events.emit('event', { type: 'lines', user: user.id })
    return { passed: r.passed.length, failed: r.failed.length }
  })

  // Deleting a module, the owner's word alone (rules M7): what runs in it, its data
  // kept, or all of it
  app.post('/api/modules/:id/delete', async (req) => {
    if (user.role !== 'owner') throw new Refused('Only the owner can delete a module.')
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const { keepData, keepAgents } = z
      .object({ keepData: z.boolean(), keepAgents: z.boolean().default(true) })
      .parse(req.body)
    const words = await deleteModule(
      world,
      id,
      keepData,
      { actor: { kind: 'person', id: user.id }, user: user.id },
      options.platform ? (dir) => options.platform?.discard(dir) : undefined,
      keepAgents,
      // a mirror its connector no longer fills goes with its module
      (mirror, table) => {
        const c = engine.connectors
          ?.known()
          .find((k) => k.manifest.title === mirror || k.manifest.name === mirror)
        return !!c && !c.tables.some((t) => t.name === table)
      },
    )
    engine.events.emit('event', { type: 'lines', user: user.id })
    return { words }
  })

  // The person renames a module by double-clicking its name in the rail: its name alone; its id,
  // key and folder stay.
  app.post('/api/modules/:id/name', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const { name } = z.object({ name: z.string().max(80) }).parse(req.body)
    const m = world.shape.renameModule(id, name, {
      actor: { kind: 'person', id: user.id },
      user: user.id,
    })
    engine.events.emit('event', { type: 'lines', user: user.id })
    return { id: m.id, name: m.name }
  })

  // the person's own business case for a module: theirs from then on
  app.post('/api/modules/:id/case', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const c = z
      .object({
        for: z.string().trim().min(1),
        keeps: z.string().trim().min(1),
        decides: z.string().trim().min(1),
      })
      .parse(req.body)
    const m = world.shape.module(id)
    if (!m) throw new Refused('That module is not there.', 'gone')
    setBusinessCase(world.shape, m, c, 'person', {
      actor: { kind: 'person', id: user.id },
      user: user.id,
    })
    engine.events.emit('event', { type: 'lines', user: user.id })
    return { ok: true }
  })

  app.get('/api/modules/:id', async (req, reply): Promise<ModuleView | undefined> => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const m = world.shape.module(id)
    if (!m) return reply.code(404).send({ problem: 'That module is not there.' })
    const k = installedKits(world).find((x) => x.module === m.id)
    const running = new Set(
      (engine.hands?.runner.runs(200) ?? [])
        .filter((r) => r.state === 'running')
        .map((r) => r.automation),
    )
    const notes = join(m.dir, 'NOTES.md')
    const everyModule = world.shape.modules()
    const everyAutomation = shownAutomations(world)
    const waiting = world.cards.waiting(user.id)
    const openTasks = world.tasks.list({ open: true }).filter((t) => !world.tasks.ofBuild(t))
    return {
      id: m.id,
      name: m.name,
      people: livesPeople(m),
      kit: k
        ? {
            name: k.kit,
            version: k.version,
            maintainer: k.maintainer,
            core: k.core,
            changes: k.maintainer ? unseenChanges(world, m.id) : 0,
            imported: k.updatedAt,
            signed: k.signed,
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
      sites: moduleNetwork(m).length,
      notes: existsSync(notes) ? readFileSync(notes, 'utf8') : '',
      checks: checksOf(world, m),
      scripts: scriptsOf(m.dir, automations(world, m.id)),
      skills: skillsOf(m.dir),
      reads: readsOf(world, m).map((r) => ({
        id: r.module?.id ?? null,
        name: r.module?.name ?? r.name,
        tables: r.tables,
      })),
      readBy: readersOf(world, m).map((r) => ({
        id: r.module.id,
        name: r.module.name,
        tables: r.tables,
      })),
      businessCase: businessCase(m),
      parent: m.parent,
      pages: pagesFor(world, m),
      tables: world.shape
        .tables(m.id)
        .filter(listed)
        .map((t) => tableSummary(world, t)),
      asks: askSteps(world, m.id),
      modules: summaries()
        .filter((c) => c.parent === m.id)
        .map((c) => {
          // what goes on in it counts what sits inside it too
          const within = new Set([c.id])
          for (let grew = true; grew; ) {
            grew = false
            for (const x of everyModule)
              if (x.parent && within.has(x.parent) && !within.has(x.id)) {
                within.add(x.id)
                grew = true
              }
          }
          const its = everyAutomation.filter((a) => a.module !== null && within.has(a.module))
          return {
            ...c,
            kit: installedKits(world).find((x) => x.module === c.id)?.kit ?? null,
            automations: its.filter((a) => a.state === 'on').length,
            running: its.filter((a) => running.has(a.id)).length,
            needs: waiting.filter((x) => x.module && within.has(x.module)).length,
            tasks: openTasks.filter((t) => t.place.module && within.has(t.place.module)).length,
          }
        }),
    }
  })

  // A module's page: the document its frame shows, the answers to what it asks (its
  // module's rows, read-only), and the page printed to a PDF with the choices the window had.
  const pageModule = (id: string) => {
    const m = world.shape.module(id)
    if (!m) throw new Refused('That module is not there.', 'gone')
    return m
  }
  // a saved version of a row's tab: the page it was saved with, for that row only
  const savedDrawing = (row: string | undefined, version: string | undefined) => {
    if (!version) return undefined
    const kept = world.db
      .prepare("SELECT record_id FROM tab_results WHERE id = ? AND kind = 'saved'")
      .get(version) as { record_id: string } | undefined
    const html = kept && kept.record_id === row ? drawingOf(world.db, version) : null
    if (!html) throw new Refused('That saved version is not there.', 'gone')
    return { id: version, html }
  }
  app.get('/api/modules/:id/pages/:name', async (req) => {
    const { id, name } = z.object({ id: z.string(), name: z.string() }).parse(req.params)
    const m = pageModule(id)
    const page = pagesFor(world, m).find((p) => p.name === name)
    if (!page) throw new Refused(`${m.name} has no page called ${name}.`)
    // drawn for one record of its table, on that record's page
    const { record, choice, version } = z
      .object({
        record: z.string().optional(),
        choice: z.string().optional(),
        version: z.string().optional(), // a saved version: drawn with the page it was saved with
      })
      .parse(req.query)
    const row = record ? pageRecord(world, m, name, record) : undefined
    const picked = choice ? (JSON.parse(choice) as Record<string, string>) : undefined
    return {
      ...page,
      html: pageDocument(
        m,
        name,
        undefined,
        row,
        picked,
        savedDrawing(row, version),
        componentsOf(world),
      ),
    }
  })
  app.post('/api/modules/:id/pages/:name/ask', async (req) => {
    const { id, name } = z.object({ id: z.string(), name: z.string() }).parse(req.params)
    const { op, args } = z
      .object({ op: z.string(), args: z.record(z.string(), z.unknown()).default({}) })
      .parse(req.body)
    return { value: pageAnswer(world, pageModule(id), op, args, name, user.id) }
  })
  app.post('/api/modules/:id/pages/:name/pdf', async (req, reply) => {
    const { id, name } = z.object({ id: z.string(), name: z.string() }).parse(req.params)
    const { inputs, record, choice, version } = z
      .object({
        inputs: z.record(z.string(), z.string()).default({}),
        record: z.string().optional(),
        // a made tab's pick and the saved version shown, printed as the window shows them
        choice: z.record(z.string(), z.string()).optional(),
        version: z.string().optional(),
      })
      .parse(req.body ?? {})
    if (!options.browsers) throw new Refused('Alpha has no browser here to print with.')
    const row = record ? pageRecord(world, pageModule(id), name, record) : undefined
    const drawn = savedDrawing(row, version)
    const pdf = await printPage(world, pageModule(id), name, {
      browsers: options.browsers,
      inputs,
      ...(row ? { record: row } : {}),
      ...(choice ? { choice } : {}),
      ...(drawn ? { version: drawn } : {}),
      me: user.id,
      as: 'pdf',
    })
    return reply.type('application/pdf').send(pdf)
  })
}
