// What a card recommends, a decision and its task, and a page's look (docs/rules.md, C1 to C3). A
// card is answered by every door through the world's own answer (the window's route and the desk's
// answer_card both end in world.cards.answer), so the cases answer there and by the desk's tool.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pageLookProblems } from '@alpha/kit-sdk'
import { worldTools } from '../engine/tools/index.ts'
import { keep } from '../modules/keep.ts'
import { rule } from './rule.ts'
import type { RuleWorld } from './world.ts'

// The ask tool as the model calls it, in a turn on the person's message.
function asking(w: RuleWorld) {
  w.say('Should we order the new oven?')
  const entry = worldTools(w.world, w.here).find((t) => t.name === 'ask')
  return async (input: Record<string, unknown>) => {
    const r = await entry?.handler(input)
    const words = r?.content.map((c) => (c.type === 'text' ? c.text : '')).join('') ?? ''
    return { words, card: /\((c_[a-z0-9]+)\)/.exec(words)?.[1] ?? null }
  }
}

const person = (w: RuleWorld) => ({ kind: 'person' as const, id: w.user.id })

rule('C1', 'what a card recommends is one of its answers, with why', {
  cases: {
    'a recommendation that is not one of its answers is refused': async (w) => {
      const before = w.world.cards.waiting().length
      const out = await asking(w)({
        question: 'Which supplier?',
        options: ['Ovens Ltd', 'Bake Co'],
        recommend: 'Someone else',
        why: 'cheaper',
      })
      return /one of its answers/.test(out.words) && w.world.cards.waiting().length === before
    },
    'a recommendation with no why is refused': async (w) => {
      const out = await asking(w)({
        question: 'Which supplier?',
        options: ['Ovens Ltd', 'Bake Co'],
        recommend: 'Ovens Ltd',
      })
      return /Say why/.test(out.words) && !out.card
    },
    'the window reads what it recommends and why, from the card': async (w) => {
      const out = await asking(w)({
        question: 'Which supplier?',
        options: ['Ovens Ltd', 'Bake Co'],
        recommend: 'Ovens Ltd',
        why: 'It delivers this week.',
      })
      const r = await w.get(`/api/cards/${out.card}`)
      const said = r.body.recommends as { answer: string; why: string } | null
      return said?.answer === 'Ovens Ltd' && said.why === 'It delivers this week.'
    },
  },
})

rule('C2', 'a decision’s yes writes its owner’s task, as the person; its no writes nothing', {
  cases: {
    'its Yes writes one task for its owner, due on its date, the person’s own act': async (w) => {
      const out = await asking(w)({
        question: 'Order the new oven?',
        decision: {
          what: 'Order the new oven',
          amount: '$4,000',
          owner: 'Kenil',
          by: '2026-12-15',
        },
      })
      if (!out.card) return false
      const from = w.lastLine()
      w.world.cards.answer(out.card, 'Yes', person(w))
      const made = w.world.tasks.list({}).filter((t) => t.title === 'Order the new oven')
      const line = w.linesAfter(from).find((l) => l.kind === 'task')
      return (
        made.length === 1 &&
        made[0]?.owner.kind === 'person' &&
        made[0].owner.id === w.user.id &&
        made[0].due?.slice(0, 10) === '2026-12-15' &&
        line?.actor.kind === 'person'
      )
    },
    'the desk’s answer on the person’s words writes it the same': async (w) => {
      const ask = asking(w)
      const out = await ask({
        question: 'Order the new oven?',
        decision: { what: 'Order the new oven', owner: 'Kenil', by: '2026-12-15' },
      })
      w.say('yes, order the new oven')
      await ask({ answer_card: out.card, choice: 'Yes', words: 'order the new oven' })
      return w.world.tasks.list({}).filter((t) => t.title === 'Order the new oven').length === 1
    },
    'its No writes nothing': async (w) => {
      const out = await asking(w)({
        question: 'Order the new oven?',
        decision: { what: 'Order the new oven', owner: 'Kenil', by: '2026-12-15' },
      })
      if (!out.card) return false
      w.world.cards.answer(out.card, 'No', person(w))
      return w.world.tasks.list({}).every((t) => t.title !== 'Order the new oven')
    },
    'an owner who does not sign in here is refused': async (w) => {
      const out = await asking(w)({
        question: 'Order the new oven?',
        decision: { what: 'Order the new oven', owner: 'Someone', by: '2026-12-15' },
      })
      return /no one called Someone/.test(out.words) && !out.card
    },
    'a decision with no date is refused': async (w) => {
      const out = await asking(w)({
        question: 'Order the new oven?',
        decision: { what: 'Order the new oven', owner: 'Kenil', by: 'soon' },
      })
      return /by when/.test(out.words) && !out.card
    },
  },
})

const SHIPPED = join(import.meta.dirname, '..', '..', '..', 'plugins')

rule('C3', 'a module’s page draws with the kit’s look alone', {
  cases: {
    'a page with a style of its own is refused when it is kept': async (w) => {
      const m = w.world.shape.module('Bakery')
      if (!m) return false
      const ctx = { actor: person(w), user: w.user.id }
      const page = (body: string) =>
        keep(w.world, m, 'pages/look.html', `<html><body>${body}</body></html>`, ctx).then(
          () => 'kept',
          (e: Error) => e.message,
        )
      const refused = await Promise.all([
        page('<style>p{color:red}</style>'),
        page('<p style="margin:4px">Sales</p>'),
        page('<script>document.body.style.color = "x"</script>'),
        page("<script>const c = '#ff0000'</script>"),
        page('<p>Install the kit</p>'),
      ])
      const fine = await page('<p>This week’s sales</p>')
      return refused.every((r) => /page kit|Alpha says/.test(r)) && fine === 'kept'
    },
    'every page Alpha ships draws with the look alone': async () => {
      const pages = readdirSync(SHIPPED).flatMap((p) => {
        const dir = join(SHIPPED, p, 'kit', 'pages')
        try {
          return readdirSync(dir).map((f) => join(dir, f))
        } catch {
          return []
        }
      })
      return pages.every((f) => pageLookProblems(f, readFileSync(f, 'utf8')).length === 0)
    },
  },
})
