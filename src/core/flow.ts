import type { TextElement } from './types'

/** Places letters one by one, for text that does not run straight. Everything is centred on 0, 0. */

const segmenter = new Intl.Segmenter()

/** Splits text into what people see as letters. Accents, joined Indic letters and emoji stay whole. */
export const letters = (text: string): string[] =>
  Array.from(segmenter.segment(text), ({ segment }) => segment)

/** One line of text, measured. `x` is where each letter starts. */
export interface MeasuredLine {
  glyphs: { text: string; x: number; width: number }[]
  width: number
}

export interface Metrics {
  /** Height of a line, in logical px. */
  line: number
  /** How far letters sit below the middle of their line. */
  baseline: number
  letterSpacing: number
  align: TextElement['align']
}

export interface PlacedGlyph {
  text: string
  /** The middle of the letter's foot. */
  x: number
  y: number
  /** In radians. */
  angle: number
  width: number
}

/** The curve a line stands on. */
export interface Arc {
  x: number
  y: number
  radius: number
  /** As canvas measures angles. */
  from: number
  to: number
  /** 1 if letters point away from the centre, -1 if towards it. */
  outward: 1 | -1
}

export interface Placed {
  glyphs: PlacedGlyph[]
  arcs: Arc[]
  columns: { x: number; y: number; width: number; height: number }[]
  width: number
  height: number
}

/** The gentlest bend that is still worked out as a circle. */
const FLATTEST = 1

/** Bends lines around a circle. Above 0 degrees they arch up; below, they hang down. */
export function bend(lines: MeasuredLine[], curve: number, metrics: Metrics): Placed {
  const { line: height, baseline, align } = metrics
  const outward = curve < 0 ? -1 : 1
  const sweep = (Math.max(Math.abs(curve), FLATTEST) * Math.PI) / 180
  const widest = Math.max(...lines.map(({ width }) => width))
  const middle = (lines.length - 1) / 2
  // The innermost line needs room: for its feet if they point inwards, or for whole letters.
  const base = Math.max(widest / sweep, (middle + (outward > 0 ? 0.4 : 1)) * height)
  const glyphs: PlacedGlyph[] = []
  const arcs: Arc[] = []
  lines.forEach((line, i) => {
    const radius = base + outward * (middle - i) * height
    const start =
      align === 'left' || align === 'justify'
        ? -widest / 2 / base
        : align === 'right'
          ? widest / 2 / base - line.width / radius
          : -line.width / 2 / radius
    for (const { text, x, width } of line.glyphs) {
      const turn = start + (x + width / 2) / radius
      glyphs.push({
        text,
        x: radius * Math.sin(turn),
        y: -outward * radius * Math.cos(turn),
        angle: outward * turn,
        width,
      })
    }
    if (line.glyphs.some(({ text }) => text.trim())) {
      const end = start + Math.max(line.width - Math.max(metrics.letterSpacing, 0), 0) / radius
      const top = -Math.PI / 2
      const [from, to] = outward > 0 ? [top + start, top + end] : [-top - end, -top - start]
      arcs.push({ x: 0, y: 0, radius, from, to, outward })
    }
  })
  return centred({ glyphs, arcs, columns: [] }, height / 2 + baseline, height / 2 - baseline)
}

/** Stacks letters from top to bottom. Each line becomes a column, from left to right. */
export function stack(lines: MeasuredLine[], fontSize: number, metrics: Metrics): Placed {
  const { line: height, baseline, align, letterSpacing } = metrics
  const step = Math.max(height + letterSpacing, 1)
  const space = step / 2
  const lengths = lines.map(({ glyphs }) =>
    glyphs.reduce((sum, { text }) => sum + (text.trim() ? step : space), 0),
  )
  const tallest = Math.max(...lengths)
  const glyphs: PlacedGlyph[] = []
  const columns: Placed['columns'] = []
  let left = 0
  lines.forEach((line, i) => {
    const width = Math.max(...line.glyphs.map((glyph) => glyph.width), fontSize * 0.3)
    const free = tallest - lengths[i]!
    let y = { left: 0, justify: 0, center: free / 2, right: free }[align]
    if (lengths[i]! > 0) columns.push({ x: left, y, width, height: lengths[i]! })
    for (const glyph of line.glyphs) {
      const room = glyph.text.trim() ? step : space
      glyphs.push({
        text: glyph.text,
        x: left + width / 2,
        y: y + room / 2 + baseline,
        angle: 0,
        width: glyph.width,
      })
      y += room
    }
    left += width + fontSize * 0.35
  })
  return centred({ glyphs, arcs: [], columns }, step / 2 + baseline, step / 2 - baseline)
}

/** Moves everything so that its box is centred on 0, 0, and measures the box. */
function centred(
  { glyphs, arcs, columns }: Omit<Placed, 'width' | 'height'>,
  above: number,
  below: number,
): Placed {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const { x, y, angle, width } of glyphs) {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    for (const across of [-width / 2, width / 2]) {
      for (const down of [-above, below]) {
        const corner = { x: x + across * cos - down * sin, y: y + across * sin + down * cos }
        left = Math.min(left, corner.x)
        right = Math.max(right, corner.x)
        top = Math.min(top, corner.y)
        bottom = Math.max(bottom, corner.y)
      }
    }
  }
  // No letters yet: room for one, so there is still something to tap.
  if (left > right) [left, top, right, bottom] = [0, 0, above + below, above + below]
  const [x, y] = [(left + right) / 2, (top + bottom) / 2]
  const move = <T extends { x: number; y: number }>(item: T) => ({
    ...item,
    x: item.x - x,
    y: item.y - y,
  })
  return {
    glyphs: glyphs.map(move),
    arcs: arcs.map(move),
    columns: columns.map(move),
    width: right - left,
    height: bottom - top,
  }
}

/** Where a gradient starts and ends, so that it just covers a box centred on `x`, `y`. */
export function gradientLine(
  box: { x: number; y: number; width: number; height: number },
  angle: number,
) {
  const radians = (angle * Math.PI) / 180
  const [cos, sin] = [Math.cos(radians), Math.sin(radians)]
  const half = (Math.abs(cos) * box.width + Math.abs(sin) * box.height) / 2
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  return {
    start: { x: x - cos * half, y: y - sin * half },
    end: { x: x + cos * half, y: y + sin * half },
  }
}
