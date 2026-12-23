import type { Rect } from './geometry'
import { SLIDE_WIDTH } from './types'

type Axis = 'x' | 'y'

export interface Guide {
  axis: Axis
  /** Artboard coordinate of the line. */
  at: number
}

/** A measured distance: one of several equal gaps, or one of several equal sizes. */
export interface Span {
  axis: Axis
  from: number
  to: number
  /** Where it sits on the other axis. */
  at: number
}

export interface SnapResult {
  dx: number
  dy: number
  guides: Guide[]
  spans: Span[]
}

export interface SnapTargets {
  x: number[]
  y: number[]
  /** Everything else on the canvas, for comparing gaps. */
  boxes: Rect[]
}

/** Lines an element can snap to: slide edges and centres, artboard top/middle/bottom, neighbours. */
export function snapTargets(
  slideCount: number,
  rows: number,
  slideHeight: number,
  neighbours: Rect[],
): SnapTargets {
  const x: number[] = []
  const y: number[] = []
  for (let i = 0; i <= slideCount * 2; i++) x.push((i * SLIDE_WIDTH) / 2)
  for (let i = 0; i <= rows * 2; i++) y.push((i * slideHeight) / 2)
  for (const box of neighbours) {
    x.push(box.x, box.x + box.width / 2, box.x + box.width)
    y.push(box.y, box.y + box.height / 2, box.y + box.height)
  }
  return { x, y, boxes: neighbours }
}

/** Differences smaller than this are rounding, not something anyone could see. */
const SAME = 0.05
const same = (a: number, b: number) => Math.abs(a - b) < SAME

const startOf = (box: Rect, axis: Axis) => box[axis]
const sizeOf = (box: Rect, axis: Axis) => (axis === 'x' ? box.width : box.height)
const endOf = (box: Rect, axis: Axis) => startOf(box, axis) + sizeOf(box, axis)
const across = (axis: Axis): Axis => (axis === 'x' ? 'y' : 'x')

const closest = (deltas: number[], threshold: number): number | null =>
  deltas.reduce<number | null>(
    (best, delta) =>
      Math.abs(delta) <= threshold && (best === null || Math.abs(delta) < Math.abs(best))
        ? delta
        : best,
    null,
  )

function nearestLine(start: number, size: number, targets: number[], threshold: number) {
  // The centre comes first, so that it wins when an edge is exactly as close.
  const points = [start + size / 2, start, start + size]
  const delta = closest(
    points.flatMap((point) => targets.map((at) => at - point)),
    threshold,
  )
  if (delta === null) return null
  const at = targets.find((target) => points.some((point) => target - point === delta))!
  return { delta, at }
}

interface Gap extends Span {
  size: number
}

/** The empty stretches between neighbours in a row (or column), in order. */
function gapsIn(row: Rect[], axis: Axis): Gap[] {
  // Only edges count, so a backdrop running behind the whole row does not fill its gaps.
  const edges = row
    .flatMap((box) => [
      { box, at: startOf(box, axis), opens: true },
      { box, at: endOf(box, axis), opens: false },
    ])
    .toSorted((a, b) => a.at - b.at)
  const other = across(axis)
  return edges.slice(1).flatMap((next, i) => {
    const last = edges[i]!
    const size = next.at - last.at
    if (last.opens || !next.opens || size < 0.5) return []
    // Halfway along the stretch where the two face each other.
    const from = Math.max(startOf(last.box, other), startOf(next.box, other))
    const to = Math.min(endOf(last.box, other), endOf(next.box, other))
    return { axis, from: last.at, to: next.at, at: (from + to) / 2, size }
  })
}

const rowOf = (box: Rect, boxes: Rect[], axis: Axis) => {
  const other = across(axis)
  return boxes.filter(
    (one) => startOf(one, other) < endOf(box, other) && endOf(one, other) > startOf(box, other),
  )
}

/** How far to the nearest place where a gap beside the box would equal another gap in its row. */
function nearestGap(box: Rect, boxes: Rect[], axis: Axis, threshold: number): number | null {
  const row = rowOf(box, boxes, axis)
  const gaps = gapsIn(row, axis)
  const start = startOf(box, axis)
  const size = sizeOf(box, axis)
  const deltas: number[] = []
  // Halfway between two others.
  for (const gap of gaps) if (gap.size > size) deltas.push((gap.from + gap.to - size) / 2 - start)
  // Beyond one of them, as far away as two others are from each other.
  for (const one of row) {
    for (const gap of gaps) {
      deltas.push(endOf(one, axis) + gap.size - start)
      deltas.push(startOf(one, axis) - gap.size - size - start)
    }
  }
  // Something may be standing in the way, in which case no gap would really match.
  const matches = (delta: number) =>
    equalGaps({ ...box, [axis]: start + delta }, boxes, axis).length > 1
  return closest(
    deltas.filter((delta) => Math.abs(delta) <= threshold && matches(delta)),
    threshold,
  )
}

/** Every gap in the row that equals one beside the box. Empty unless there are at least two. */
function equalGaps(box: Rect, boxes: Rect[], axis: Axis): Span[] {
  const gaps = gapsIn([...rowOf(box, boxes, axis), box], axis)
  const beside = gaps.filter(
    (gap) => gap.to === startOf(box, axis) || gap.from === endOf(box, axis),
  )
  return beside
    .map(({ size }) => gaps.filter((gap) => same(gap.size, size)))
    .reduce((best, found) => (found.length > best.length ? found : best), [])
    .map(({ axis: along, from, to, at }) => ({ axis: along, from, to, at }))
}

/**
 * How far to nudge a moving box so that its edge or centre lands on the closest line, or so that
 * the gaps around it become equal, whichever is nearer. `threshold` is in artboard units; divide
 * screen px by the zoom so the pull feels the same at every zoom level.
 */
export function snapBox(box: Rect, targets: SnapTargets, threshold: number): SnapResult {
  const along = (axis: Axis) => {
    const line = nearestLine(startOf(box, axis), sizeOf(box, axis), targets[axis], threshold)
    const gap = nearestGap(box, targets.boxes, axis, threshold)
    const delta = closest(
      [line?.delta, gap].filter((value) => value != null),
      threshold,
    )
    const guides = line && line.delta === delta ? [{ axis, at: line.at }] : []
    return { delta: delta ?? 0, guides }
  }
  const x = along('x')
  const y = along('y')
  const placed = { ...box, x: box.x + x.delta, y: box.y + y.delta }
  const spans = (['x', 'y'] as const).flatMap((axis) => {
    const found = equalGaps(placed, targets.boxes, axis)
    return found.length > 1 ? found : []
  })
  return { dx: x.delta, dy: y.delta, guides: [...x.guides, ...y.guides], spans }
}

interface Size {
  width: number
  height: number
}

/**
 * Pulls a size being changed towards the sizes of other things. `sides` are the ones free to
 * change. With `keepRatio`, only the closer side snaps and the other follows it.
 */
export function snapSize(
  size: Size,
  others: Size[],
  sides: readonly (keyof Size)[],
  keepRatio: boolean,
  threshold: number,
): Size {
  const found = sides.flatMap((side) => {
    const delta = closest(
      others.map((other) => other[side] - size[side]),
      threshold,
    )
    return delta === null ? [] : { side, delta }
  })
  if (!keepRatio) {
    const next = { ...size }
    for (const { side, delta } of found) next[side] += delta
    return next
  }
  const best = found.toSorted((a, b) => Math.abs(a.delta) - Math.abs(b.delta))[0]
  if (!best) return size
  const scale = (size[best.side] + best.delta) / size[best.side]
  return { width: size.width * scale, height: size.height * scale }
}

/** Marks a side of the box, and the same side of everything that matches it. */
export function equalSizes(box: Rect, others: Rect[], sides: readonly (keyof Size)[]): Span[] {
  return sides.flatMap((side) => {
    const matching = others.filter((other) => same(other[side], box[side]))
    if (matching.length === 0) return []
    const axis = side === 'width' ? 'x' : 'y'
    return [box, ...matching].map((one) => ({
      axis,
      from: startOf(one, axis),
      to: endOf(one, axis),
      at: endOf(one, across(axis)),
    }))
  })
}
