// Writes what is made from the kit format's own words (kit-sdk): docs/kit-api.md (a script's calls),
// docs/kit-format.md (every part of a kit, with what it is and when to use it), the guide topics
// every agent reads before it writes a part (core/config/guide/), and the JSON schemas of
// module.yaml, rules.yaml, a workflow's front matter and an agent's routine's. A test in pnpm check keeps them the
// same as the code, and refuses a part with no words.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  AutomationFront,
  formatProblems,
  KitRules,
  kitFormat,
  Manifest,
  reference,
  topicFiles,
  WorkflowFront,
} from '@alpha/kit-sdk'
import { z } from 'zod'

const problems = formatProblems()
if (problems.length) {
  console.error('A part of the kit format has no words yet; write them in kit-sdk first:')
  for (const p of problems) console.error(`- ${p}`)
  process.exit(1)
}

const root = join(import.meta.dirname, '..')
const docs = join(root, 'docs')
writeFileSync(join(docs, 'kit-api.md'), reference())
writeFileSync(join(docs, 'kit-format.md'), kitFormat())
mkdirSync(join(docs, 'kit-schemas'), { recursive: true })
writeFileSync(
  join(docs, 'kit-schemas', 'module.yaml.json'),
  `${JSON.stringify(z.toJSONSchema(Manifest, { io: 'input' }), null, 2)}\n`,
)
writeFileSync(
  join(docs, 'kit-schemas', 'automation.json'),
  `${JSON.stringify(z.toJSONSchema(AutomationFront, { io: 'input' }), null, 2)}\n`,
)
writeFileSync(
  join(docs, 'kit-schemas', 'workflow.json'),
  `${JSON.stringify(z.toJSONSchema(WorkflowFront, { io: 'input' }), null, 2)}\n`,
)
writeFileSync(
  join(docs, 'kit-schemas', 'rules.yaml.json'),
  `${JSON.stringify(z.toJSONSchema(KitRules, { io: 'input' }), null, 2)}\n`,
)
// the guide topics: one file each, and none left over from a topic that went
const guide = join(root, 'core', 'config', 'guide')
mkdirSync(guide, { recursive: true })
const files = topicFiles()
for (const f of readdirSync(guide)) if (!(f in files)) rmSync(join(guide, f))
for (const [f, text] of Object.entries(files)) writeFileSync(join(guide, f), text)
console.log(
  `docs/kit-api.md, docs/kit-format.md, docs/kit-schemas and ${Object.keys(files).length} guide topics written`,
)
