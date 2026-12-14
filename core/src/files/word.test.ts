// A Word document read by its lines: its headings, its lists and its tables in order, and a file
// that is no document kept as it is.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readBytes } from '@alpha/connector-files'
import {
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
} from 'docx'
import { expect, it } from 'vitest'
import { config } from '../config.ts'
import { World } from '../world/world.ts'
import { onceRead, pictureOf, takeIn } from './documents.ts'

const cell = (words: string) => new TableCell({ children: [new Paragraph(words)] })

it('reads a Word document in order: headings, a list, and a table by its rows', async () => {
  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({ text: 'Tool loans', heading: HeadingLevel.TITLE }),
          new Paragraph({ text: 'What it keeps', heading: HeadingLevel.HEADING_2 }),
          new Paragraph({
            children: [new TextRun('Each tool, its '), new TextRun({ text: 'owner', bold: true })],
          }),
          new Paragraph({ text: 'Drills & saws', bullet: { level: 0 } }),
          new Paragraph(''),
          new Table({
            rows: [
              new TableRow({ children: [cell('Field'), cell('Kind')] }),
              new TableRow({ children: [cell('Due back'), cell('A date')] }),
            ],
          }),
          new Paragraph('Last line'),
        ],
      },
    ],
  })
  const read = readBytes(new Uint8Array(await Packer.toBuffer(doc)), 'Spec.DOCX', '')
  expect(read.kind).toBe('text')
  expect(read.chunks.map((c) => c.words)).toEqual([
    '# Tool loans',
    '## What it keeps',
    'Each tool, its owner',
    '- Drills & saws',
    'Field | Kind',
    'Due back | A date',
    'Last line',
  ])
  expect(read.chunks[2]?.position).toEqual({ line: 3 })
})

it('keeps one it cannot open as it is', () => {
  expect(readBytes(new TextEncoder().encode('not a document'), 'spec.docx', '').kind).toBe('kept')
})

it('shows an agent a picture as it is, unless it is bigger than the model takes', async () => {
  const home = mkdtempSync(join(tmpdir(), 'alpha-pictures-'))
  const world = await World.open(join(home, 'tenants', 't_test'))
  const ctx = { actor: { kind: 'person' as const, id: world.owner('Kenil').id } }
  const kept = (bytes: Uint8Array, name: string, mime: string) =>
    takeIn(world, bytes, name, mime, ctx).file
  const sketch = kept(new Uint8Array([0x89, 0x50, 0x4e, 0x47]), 'sketch.png', 'image/png')
  expect(pictureOf(world, sketch)).toEqual({ data: 'iVBORw==', mimeType: 'image/png' })
  const big = new Uint8Array(config.limits().picture_look_bytes + 1)
  expect(pictureOf(world, kept(big, 'big.png', 'image/png'))).toBeNull()
  expect(pictureOf(world, kept(new Uint8Array([65]), 'notes.txt', 'text/plain'))).toBeNull()
  // a file that is not being read now is never waited for
  await onceRead(sketch.hash)
  world.close()
  rmSync(home, { recursive: true, force: true })
})
