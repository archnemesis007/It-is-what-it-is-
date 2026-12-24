import type Konva from 'konva'
import { filmBand, phoneBezel } from '@/core/frames'
import type { Mask } from '@/core/types'

/** The part of a canvas that outlines need. Konva's context, a plain one and a Path2D all have it. */
export type Pen = Konva.Context | CanvasRenderingContext2D

type Pair = [number, number]

interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** Points of a regular star or polygon, stretched so that it touches every side of its box. */
function touching(points: Pair[]): Pair[] {
  const xs = points.map(([x]) => x)
  const ys = points.map(([, y]) => y)
  const [left, top] = [Math.min(...xs), Math.min(...ys)]
  const [width, height] = [Math.max(...xs) - left, Math.max(...ys) - top]
  return points.map(([x, y]) => [(x - left) / width - 0.5, (y - top) / height - 0.5])
}

const around = (count: number, radius: (i: number) => number): Pair[] =>
  Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 - Math.PI / 2
    return [Math.cos(angle) * radius(i), Math.sin(angle) * radius(i)]
  })

const POLYGONS: Partial<Record<Mask, Pair[]>> = {
  diamond: touching(around(4, () => 1)),
  hexagon: touching(around(6, () => 1)),
  // Fatter than a drawn star, so that more of the photo shows.
  star: touching(around(10, (i) => (i % 2 ? 0.52 : 1))),
  burst: touching(around(28, (i) => (i % 2 ? 0.82 : 1))),
  triangle: touching([
    [0, 0],
    [1, 2],
    [-1, 2],
  ]),
  slant: touching([
    [0.22, 0],
    [1, 0],
    [0.78, 1],
    [0, 1],
  ]),
  plus: touching([
    [1, 0],
    [2, 0],
    [2, 1],
    [3, 1],
    [3, 2],
    [2, 2],
    [2, 3],
    [1, 3],
    [1, 2],
    [0, 2],
    [0, 1],
    [1, 1],
  ]),
}

/** A closed line of petals: half circles standing on a ring. */
function petals(pen: Pen, count: number, w: number, h: number) {
  const step = (Math.PI * 2) / count
  // Each petal is as wide as the gap between two neighbours, and together they just fill the box.
  const ring = 0.5 / (Math.cos(step / 2) + Math.sin(step / 2))
  const radius = ring * Math.sin(step / 2)
  for (let i = 0; i < count; i++) {
    const angle = i * step - Math.PI / 2
    const middle = ring * Math.cos(step / 2)
    for (let j = 0; j <= 12; j++) {
      const turn = angle - Math.PI / 2 + (j / 12) * Math.PI
      const x = (Math.cos(angle) * middle + Math.cos(turn) * radius) * w
      const y = (Math.sin(angle) * middle + Math.sin(turn) * radius) * h
      if (i + j === 0) pen.moveTo(x, y)
      else pen.lineTo(x, y)
    }
  }
  pen.closePath()
}

const BLOB = touching(around(6, (i) => [0.94, 1.1, 0.86, 1, 1.12, 0.84][i]!))

function polygon(pen: Pen, points: Pair[], w: number, h: number) {
  points.forEach(([x, y], i) => (i ? pen.lineTo(x * w, y * h) : pen.moveTo(x * w, y * h)))
  pen.closePath()
}

/** A closed curve through the points. */
function smooth(pen: Pen, points: Pair[], w: number, h: number) {
  const at = (i: number) => points[(i + points.length) % points.length]!
  pen.moveTo(at(0)[0] * w, at(0)[1] * h)
  points.forEach((_, i) => {
    const [before, from, to, after] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    pen.bezierCurveTo(
      (from[0] + (to[0] - before[0]) / 6) * w,
      (from[1] + (to[1] - before[1]) / 6) * h,
      (to[0] - (after[0] - from[0]) / 6) * w,
      (to[1] - (after[1] - from[1]) / 6) * h,
      to[0] * w,
      to[1] * h,
    )
  })
  pen.closePath()
}

/** Control points of each curve, as fractions of the box. Every curve starts where the last one ended. */
const HEART: [Pair, Pair, Pair][] = [
  [
    [0.36, 0.86],
    [0, 0.62],
    [0, 0.3],
  ],
  [
    [0, 0.1],
    [0.13, 0],
    [0.27, 0],
  ],
  [
    [0.38, 0],
    [0.46, 0.07],
    [0.5, 0.18],
  ],
  [
    [0.54, 0.07],
    [0.62, 0],
    [0.73, 0],
  ],
  [
    [0.87, 0],
    [1, 0.1],
    [1, 0.3],
  ],
  [
    [1, 0.62],
    [0.64, 0.86],
    [0.5, 1],
  ],
]

function heart(pen: Pen, w: number, h: number) {
  const at = ([x, y]: Pair) => [(x - 0.5) * w, (y - 0.5) * h] as const
  pen.moveTo(...at([0.5, 1]))
  for (const [a, b, end] of HEART) pen.bezierCurveTo(...at(a), ...at(b), ...at(end))
  pen.closePath()
}

/** The heart as many short straight lines, centred like the polygons. */
const heartPoints = (): Pair[] => {
  let from: Pair = [0.5, 1]
  return HEART.flatMap(([a, b, end]) => {
    const start = from
    from = end
    return Array.from({ length: 16 }, (_, i): Pair => {
      const t = i / 16
      const on = (axis: 0 | 1) =>
        (1 - t) ** 3 * start[axis] +
        3 * (1 - t) ** 2 * t * a[axis] +
        3 * (1 - t) * t ** 2 * b[axis] +
        t ** 3 * end[axis] -
        0.5
      return [on(0), on(1)]
    })
  })
}

/** Moves every side of a clockwise polygon inwards by the same distance. */
export function insetPolygon(points: Pair[], distance: number): Pair[] {
  const normals = points.map(([x, y], i): Pair => {
    const [nextX, nextY] = points[(i + 1) % points.length]!
    const length = Math.hypot(nextX - x, nextY - y) || 1
    return [-(nextY - y) / length, (nextX - x) / length]
  })
  return points.map(([x, y], i) => {
    const before = normals[(i + points.length - 1) % points.length]!
    const after = normals[i]!
    // Where the two moved sides meet.
    const reach = distance / Math.max(1 + before[0] * after[0] + before[1] * after[1], 0.05)
    return [x + (before[0] + after[0]) * reach, y + (before[1] + after[1]) * reach]
  })
}

/** 0 to 1. The same every time, so a torn edge never changes between the editor and the export. */
const jitter = (n: number) => {
  const value = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return value - Math.floor(value)
}

function torn(pen: Pen, w: number, h: number) {
  const depth = Math.min(Math.min(w, h) * 0.05, 9)
  let seed = 0
  const edge = (length: number, place: (along: number, inwards: number) => [number, number]) => {
    const steps = Math.max(4, Math.round(length / 7))
    for (let i = 0; i < steps; i++) {
      seed += 1
      // A slow wave with small tears on it looks more like paper than noise alone.
      const inwards = (0.35 + 0.35 * Math.sin(seed * 0.55) + 0.3 * jitter(seed)) * depth
      const [x, y] = place(((i + 0.2 + 0.6 * jitter(seed + 500)) / steps) * length, inwards)
      if (seed === 1) pen.moveTo(x, y)
      else pen.lineTo(x, y)
    }
  }
  const [r, b] = [w / 2, h / 2]
  edge(w, (along, inwards) => [-r + along, -b + inwards])
  edge(h, (along, inwards) => [r - inwards, -b + along])
  edge(w, (along, inwards) => [r - along, b - inwards])
  edge(h, (along, inwards) => [-r + inwards, b - along])
  pen.closePath()
}

/** A flat bottom with round ends, and three puffs on top. */
function cloud(pen: Pen, w: number, h: number) {
  const at = (x: number, y: number) => [(x - 0.5) * w, (y - 0.5) * h] as const
  const curve = (...points: [number, number, number, number, number, number]) =>
    pen.bezierCurveTo(
      ...at(points[0], points[1]),
      ...at(points[2], points[3]),
      ...at(points[4], points[5]),
    )
  pen.moveTo(...at(0.2, 1))
  curve(0.08, 1, 0, 0.88, 0, 0.73)
  curve(0, 0.57, 0.08, 0.46, 0.18, 0.45)
  curve(0.17, 0.27, 0.27, 0.14, 0.38, 0.17)
  curve(0.45, -0.06, 0.72, -0.06, 0.77, 0.28)
  curve(0.9, 0.26, 1, 0.45, 1, 0.65)
  curve(1, 0.86, 0.91, 1, 0.78, 1)
  pen.closePath()
}

/** A rounded box with a tail at the bottom left. */
function bubble(pen: Pen, w: number, h: number) {
  const [r, tail] = [Math.min(w, h * 0.82) * 0.24, h * 0.18]
  const [left, top, right, bottom] = [-w / 2, -h / 2, w / 2, h / 2 - tail]
  pen.moveTo(left + r, top)
  pen.lineTo(right - r, top)
  pen.arc(right - r, top + r, r, -Math.PI / 2, 0, false)
  pen.lineTo(right, bottom - r)
  pen.arc(right - r, bottom - r, r, 0, Math.PI / 2, false)
  pen.lineTo(left + r + tail * 1.1, bottom)
  pen.lineTo(left + r * 0.8, bottom + tail)
  pen.lineTo(left + r, bottom)
  pen.arc(left + r, bottom - r, r, Math.PI / 2, Math.PI, false)
  pen.lineTo(left, top + r)
  pen.arc(left + r, top + r, r, Math.PI, Math.PI * 1.5, false)
  pen.closePath()
}

/** A rectangle with a row of half circles bitten out of every side. */
function stamp(pen: Pen, w: number, h: number) {
  const pitch = Math.min(w, h) / Math.max(6, Math.round(Math.min(w, h) / 13))
  const side = (
    length: number,
    from: readonly [number, number],
    direction: readonly [number, number],
    angle: number,
  ) => {
    const count = Math.max(2, Math.round(length / pitch))
    const gap = length / count
    const radius = gap * 0.3
    for (let i = 0; i < count; i++) {
      const along = (i + 0.5) * gap
      pen.arc(
        from[0] + direction[0] * along,
        from[1] + direction[1] * along,
        radius,
        angle + Math.PI,
        angle,
        true,
      )
    }
  }
  const [r, b] = [w / 2, h / 2]
  pen.moveTo(-r, -b)
  side(w, [-r, -b], [1, 0], 0)
  pen.lineTo(r, -b)
  side(h, [r, -b], [0, 1], Math.PI / 2)
  pen.lineTo(r, b)
  side(w, [r, b], [-1, 0], Math.PI)
  pen.lineTo(-r, b)
  side(h, [-r, b], [0, -1], -Math.PI / 2)
  pen.closePath()
}

/**
 * Adds a rounded rectangle drawn the other way round. Canvas fills count direction, so inside another
 * outline this makes a hole.
 */
export function traceHole(pen: Pen, { x, y, width, height }: Box, radius: number) {
  const r = Math.min(radius, width / 2, height / 2)
  const [right, bottom] = [x + width, y + height]
  pen.moveTo(x + r, y)
  pen.arc(x + r, y + r, r, -Math.PI / 2, Math.PI, true)
  pen.arc(x + r, bottom - r, r, Math.PI, Math.PI / 2, true)
  pen.arc(right - r, bottom - r, r, Math.PI / 2, 0, true)
  pen.arc(right - r, y + r, r, 0, -Math.PI / 2, true)
  pen.closePath()
}

function film(pen: Pen, w: number, h: number) {
  pen.rect(-w / 2, -h / 2, w, h)
  const band = filmBand(w, h)
  const count = Math.max(3, Math.round(w / (band * 1.05)))
  const gap = w / count
  const hole = { width: gap * 0.5, height: band * 0.5 }
  for (let i = 0; i < count; i++) {
    const x = -w / 2 + (i + 0.5) * gap - hole.width / 2
    for (const y of [-h / 2 + band * 0.25, h / 2 - band * 0.75]) {
      traceHole(pen, { x, y, ...hole }, band * 0.1)
    }
  }
}

export const phoneRadius = (w: number, h: number) => Math.min(w, h) * 0.13

/** Starts a path and traces a frame's outline, centred on the origin. */
export function traceMask(pen: Pen, mask: Mask, width: number, height: number, corners: number) {
  const w = Math.max(width, 0)
  const h = Math.max(height, 0)
  const points = POLYGONS[mask]
  pen.beginPath()
  if (points) return polygon(pen, points, w, h)
  switch (mask) {
    case 'ellipse':
      pen.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2)
      return pen.closePath()
    case 'heart':
      return heart(pen, w, h)
    case 'blob':
      return smooth(pen, BLOB, w, h)
    case 'flower':
      return petals(pen, 8, w, h)
    case 'cloud':
      return cloud(pen, w, h)
    case 'half':
      pen.ellipse(0, h / 2, w / 2, h, 0, Math.PI, Math.PI * 2)
      return pen.closePath()
    case 'bubble':
      return bubble(pen, w, h)
    case 'torn':
      return torn(pen, w, h)
    case 'stamp':
      return stamp(pen, w, h)
    case 'film':
      return film(pen, w, h)
    case 'phone':
      return pen.roundRect(-w / 2, -h / 2, w, h, phoneRadius(w, h))
    default: {
      const limit = Math.min(w, h) / 2
      const bottom = Math.min(Math.max(corners, 0), limit)
      const top = mask === 'arch' ? limit : bottom
      pen.roundRect(-w / 2, -h / 2, w, h, [top, top, bottom, bottom])
      pen.closePath()
    }
  }
}

/** Starts a path and traces a line that follows a frame's outline, this far inside it. */
export function traceInset(
  pen: Pen,
  mask: Mask,
  width: number,
  height: number,
  corners: number,
  inset: number,
) {
  const points = mask === 'heart' ? heartPoints() : POLYGONS[mask]
  if (!points) {
    return traceMask(pen, mask, width - inset * 2, height - inset * 2, corners - inset)
  }
  pen.beginPath()
  const sized = points.map(([x, y]): Pair => [x * width, y * height])
  polygon(pen, insetPolygon(sized, inset), 1, 1)
}

/** Starts a path and traces where the photo shows, inside frames that have a body. */
export function traceWindow(
  pen: Pen,
  mask: Mask,
  window: Box,
  frame: Pick<Box, 'width' | 'height'>,
) {
  pen.beginPath()
  const { x, y, width, height } = window
  pen.roundRect(x, y, Math.max(width, 0), Math.max(height, 0), windowRadius(mask, frame))
  pen.closePath()
}

export const windowRadius = (mask: Mask, { width, height }: Pick<Box, 'width' | 'height'>) =>
  mask === 'phone' ? phoneRadius(width, height) - phoneBezel(width, height) : 0
