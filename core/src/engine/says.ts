// Whether words hold one of a list's entries as whole words; "sign" leaves out sign in, up and out.
export function says(list: string[], words: string): boolean {
  const text = words.replace(/\bsign (?:in|up|out)\b/gi, '')
  const any = list.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+'))
  return new RegExp(`\\b(?:${any.join('|')})\\b`, 'i').test(text)
}
