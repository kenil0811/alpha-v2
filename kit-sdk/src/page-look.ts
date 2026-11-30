// A module's page draws with Alpha's look alone (rules C3): the page kit's blocks, which take
// the window's own colours, type and card, never a look of the page's own. What a page may not
// write: a <style> of its own, a style= on an element or a script setting one, a colour written
// out, a font of its own, and the few words the window never says of Alpha itself. The core
// refuses such a page when it is kept, and `pnpm kit check` reports one a kit ships. The frame
// stays open to inline styles (Kenil, 29 Nov): this check is the wall.

// Alpha's own words a page says as the window does: the parts of the window's list
// (window/src/vocabulary.ts) that are never a business's word too
const NEVER_ON_A_PAGE: [RegExp, string][] = [
  [/\bkits?\b/i, 'module'],
  [/\bcoming soon\b/i, 'nothing until it can'],
  [/\blog (?:out|in)\b/i, 'Sign out, Sign in'],
  [/\bRead now\b/, 'Sync'],
]

const LOOK: [RegExp, string][] = [
  [/<style\b/i, 'a <style> of its own'],
  [/<[a-z][\w-]*\b[^>]*\sstyle\s*=/i, 'a style= on an element'],
  [
    /\.style\.[a-zA-Z]+\s*=(?!=)|\.style\.setProperty\(|\.cssText\s*=|setAttribute\(\s*['"]style['"]/,
    'a script setting a style',
  ],
  [
    /(?:^|[\s:'"(,=])#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b(?![\w/-])/,
    'a colour written out',
  ],
  [/\b(?:rgba?|hsla?)\(/i, 'a colour written out'],
  [/font-family\s*:|@font-face|fonts\.googleapis/i, 'a font of its own'],
]

// The page's words and code, with its comments taken out: what it draws, not what it notes.
function bare(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1')
}

// What a page says: its quoted words and the text between its tags.
function said(text: string): string[] {
  return [
    ...[...text.matchAll(/(['"`])((?:(?!\1)[^\\\n]|\\.)*)\1/g)].map((m) => m[2] ?? ''),
    ...[...text.matchAll(/>([^<>{}=]*[A-Za-z][^<>{}=]*)</g)].map((m) => m[1] ?? ''),
  ]
}

// What is wrong with a page's look, in plain sentences; none when it draws with Alpha's.
export function pageLookProblems(name: string, html: string): string[] {
  const text = bare(html)
  const problems = new Set<string>()
  for (const [re, what] of LOOK)
    if (re.test(text))
      problems.add(`${name} has ${what}: a page draws with the page kit's look alone.`)
  for (const words of said(text))
    for (const [re, instead] of NEVER_ON_A_PAGE)
      if (re.test(words))
        problems.add(`${name} says “${words.trim().slice(0, 40)}”: Alpha says ${instead}.`)
  return [...problems]
}

// What is wrong with a module's custom component (components/<name>.js, tabs on every row step 5),
// in plain sentences: it registers the one block its file is named for, draws with the kit's look
// alone (the page walls; place() is its one way to say where and how big), and reaches nothing.
export function componentProblems(file: string, js: string): string[] {
  const name = (file.split('/').pop() ?? '').replace(/\.js$/, '')
  const problems = new Set<string>()
  if (!/^[a-z][a-z0-9-]*$/.test(name))
    problems.add(`${file}: a component's name is small letters, digits and dashes.`)
  if (!new RegExp(`alphaKit\\.component\\(\\s*['"\`]${name}['"\`]`).test(js))
    problems.add(`${file} must register its block as alphaKit.component('${name}', …).`)
  for (const [re, what] of LOOK)
    if (re.test(js))
      problems.add(
        `${file} has ${what}: a component draws with the page kit's look alone, and says where and how big with place().`,
      )
  if (/\bstyle\s*:/.test(js))
    problems.add(
      `${file} sets a style: a component draws with the page kit's look alone, and says where and how big with place().`,
    )
  if (/\b(?:fetch|XMLHttpRequest|WebSocket|importScripts)\b|\bimport\s*\(/.test(js))
    problems.add(
      `${file} reaches outside its page: a component draws what the page hands it, nothing more.`,
    )
  return [...problems]
}
