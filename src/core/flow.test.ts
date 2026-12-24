import { expect, it } from 'vitest'
import { bend, gradientLine, letters, stack, type MeasuredLine } from './flow'

/** Letters 10 wide. */
const line = (text: string): MeasuredLine => ({
  glyphs: [...text].map((letter, i) => ({ text: letter, x: i * 10, width: 10 })),
  width: text.length * 10,
})
const metrics = { line: 20, baseline: 5, letterSpacing: 0, align: 'center' as const }

it('arches text up or down around its middle', () => {
  const up = bend([line('ABCDE')], 90, metrics)
  const [first, , middle, , last] = up.glyphs
  expect(middle!.x).toBeCloseTo(0)
  expect(middle!.angle).toBeCloseTo(0)
  expect(first!.x).toBeCloseTo(-last!.x)
  // Canvas y grows downwards.
  expect(middle!.y).toBeLessThan(first!.y)
  expect(first!.angle).toBeLessThan(0)
  const down = bend([line('ABCDE')], -90, metrics)
  expect(down.glyphs[2]!.y).toBeGreaterThan(down.glyphs[0]!.y)
  expect(down.glyphs[0]!.angle).toBeGreaterThan(0)
  expect(down.glyphs[0]!.x).toBeLessThan(down.glyphs[4]!.x)
})

it('is as good as straight with no bend, and closes the circle at 360', () => {
  const flat = bend([line('ABCDE')], 0, metrics)
  expect(flat.width).toBeCloseTo(50, 0)
  expect(flat.height).toBeCloseTo(20, 0)
  const round = bend([line('ABCDEFGHIJKLMNOP')], 360, metrics)
  const [first, last] = [round.glyphs[0]!, round.glyphs.at(-1)!]
  expect(Math.hypot(first.x - last.x, first.y - last.y)).toBeCloseTo(10, 0)
  expect(round.width).toBeCloseTo(round.height, 0)
  // Short words close too: the last letter ends next to where the first one starts.
  const short = bend([line('ABCDEF')], 360, metrics).glyphs
  expect(short[0]!.angle + 2 * Math.PI - short[5]!.angle).toBeCloseTo((2 * Math.PI) / 6)
})

it('keeps the first line above the second either way, and never turns a circle inside out', () => {
  for (const curve of [120, -120, 360, -360]) {
    const { glyphs, arcs } = bend([line('ABC'), line('DEF'), line('GHI')], curve, metrics)
    expect(glyphs[1]!.y).toBeLessThan(glyphs[4]!.y)
    expect(glyphs[4]!.y).toBeLessThan(glyphs[7]!.y)
    for (const { radius } of arcs) expect(radius).toBeGreaterThan(0)
  }
})

it('stacks letters in columns', () => {
  const { glyphs, columns, height } = stack([line('A BC'), line('D')], 20, metrics)
  expect(glyphs.map(({ text }) => text)).toEqual(['A', ' ', 'B', 'C', 'D'])
  expect(glyphs[0]!.x).toBe(glyphs[2]!.x)
  // A space takes half the room of a letter.
  expect(glyphs[2]!.y - glyphs[0]!.y).toBe(30)
  expect(glyphs[3]!.y - glyphs[2]!.y).toBe(20)
  expect(glyphs[4]!.x).toBeGreaterThan(glyphs[0]!.x)
  expect(columns).toHaveLength(2)
  expect(height).toBeGreaterThanOrEqual(70)
})

it('gives empty text a box that can be tapped', () => {
  const empty = { glyphs: [], width: 0 }
  for (const placed of [bend([empty], 90, metrics), stack([empty], 20, metrics)]) {
    expect(placed.width).toBeGreaterThan(0)
    expect(placed.height).toBeGreaterThan(0)
    expect(placed.arcs.concat()).toEqual([])
  }
})

it('keeps joined letters whole', () => {
  expect(letters('éa')).toEqual(['é', 'a'])
  expect(letters('বাংলা')).toEqual(['বাং', 'লা'])
  expect(letters('👩‍👧!')).toEqual(['👩‍👧', '!'])
})

it('runs a gradient from edge to edge', () => {
  const box = { x: -50, y: -10, width: 100, height: 20 }
  expect(gradientLine(box, 0)).toEqual({ start: { x: -50, y: 0 }, end: { x: 50, y: 0 } })
  const down = gradientLine(box, 90)
  expect(down.start.y).toBeCloseTo(-10)
  expect(down.end.y).toBeCloseTo(10)
})
