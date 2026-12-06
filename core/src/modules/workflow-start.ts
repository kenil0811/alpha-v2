// A workflow's start changed where it shows, on its head line (the workflows design, step 4, call
// 9): its file's trigger written anew and kept as any change to a module's file is, by the person,
// so a kit's workflow file becomes the firm's own as any changed kit file does. The rest of the
// file stays word for word.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Trigger } from '@alpha/kit-sdk'
import { Document, isMap, isScalar, parseDocument, visit } from 'yaml'
import { Refused } from '../world/kinds.ts'
import type { WriteCtx } from '../world/shape/index.ts'
import type { World } from '../world/world.ts'
import { refuseWhen } from './agent-automations.ts'
import { type Automation, whenWords } from './automations.ts'
import { keep } from './keep.ts'

export async function changeStart(
  world: World,
  a: Automation,
  when: Trigger,
  ctx: WriteCtx,
): Promise<{ name: string; when: string }> {
  const module = a.module ? world.shape.module(a.module) : undefined
  if (!module) throw new Refused('That workflow is not there.', 'gone')
  refuseWhen(world, when)
  const text = readFileSync(join(module.dir, a.file), 'utf8')
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text)
  if (!m) throw new Refused(`${a.file} has no front matter.`)
  const head = m[1] as string
  const front = parseDocument(head)
  const at = isMap(front.contents)
    ? front.contents.items.find((p) => isScalar(p.key) && p.key.value === 'trigger')?.value?.range
    : undefined
  // the trigger's words replaced where they stand, every other line as it was
  const next = at
    ? `${head.slice(0, at[0])}${flowOf(when)}${head.slice(at[1])}`
    : `${head}\ntrigger: ${flowOf(when)}`
  await keep(world, module, a.file, `---\n${next}\n---\n${m[2]}`, ctx)
  return { name: a.name, when: whenWords(when) }
}

// A trigger written as a kit writes one: on one line, a time in quotes.
function flowOf(when: Trigger): string {
  const doc = new Document(when)
  visit(doc, {
    Map: (_, n) => {
      n.flow = true
    },
    Scalar: (_, n) => {
      if (typeof n.value === 'string' && /^\d/.test(n.value)) n.type = 'QUOTE_SINGLE'
    },
  })
  return String(doc).trim()
}
