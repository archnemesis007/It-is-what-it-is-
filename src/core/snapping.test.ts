import { describe, expect, it } from 'vitest'
import { equalSizes, snapBox, snapSize, snapTargets } from './snapping'

const targets = snapTargets(3, 1, 450, [])
const box = (x: number, y: number) => ({ x, y, width: 100, height: 80 })

describe('snapping', () => {
  it('pulls an edge onto a slide seam', () => {
    expect(snapBox(box(363, 100), targets, 5)).toEqual({
      dx: -3,
      dy: 0,
      guides: [{ axis: 'x', at: 360 }],
      spans: [],
    })
  })

  it('pulls the centre onto a slide centre on both axes', () => {
    const result = snapBox(box(132, 183), targets, 5)
    expect([result.dx, result.dy]).toEqual([-2, 2])
  })

  it('leaves the box alone outside the threshold', () => {
    expect(snapBox(box(370, 100), targets, 5).guides).toEqual([])
  })

  it('snaps to neighbours', () => {
    const near = snapTargets(3, 1, 450, [{ x: 20, y: 20, width: 33, height: 40 }])
    expect(snapBox(box(55, 100), near, 5).dx).toBe(-2)
  })
})

describe('equal gaps', () => {
  // Two boxes in a row, 23 apart, away from every slide line.
  const a = { x: 31, y: 100, width: 60, height: 80 }
  const b = { x: 114, y: 110, width: 70, height: 80 }
  const row = (...more: (typeof a)[]) => snapTargets(3, 1, 450, [a, b, ...more])
  const third = (x: number) => ({ x, y: 137, width: 61, height: 40 })

  it('catches when the third gap matches the first, and marks both', () => {
    // b ends at 184, so the match is at 207.
    const result = snapBox(third(210), row(), 5)
    expect(result.dx).toBe(-3)
    expect(result.guides.filter(({ axis }) => axis === 'x')).toEqual([])
    expect(result.spans.map(({ from, to }) => [from, to])).toEqual([
      [91, 114],
      [184, 207],
    ])
  })

  it('works on the other side, and in the middle', () => {
    expect(snapBox({ ...third(-55), width: 61 }, row(), 5).dx).toBe(2)
    const far = { x: 293, y: 100, width: 50, height: 80 }
    // 109 between b and far, less 61, leaves 24 each side.
    expect(snapBox(third(210), snapTargets(3, 1, 450, [b, far]), 5).dx).toBe(-2)
  })

  it('ignores things in other rows, and sees through a backdrop', () => {
    expect(snapBox({ ...third(210), y: 300 }, row(), 5).spans).toEqual([])
    const backdrop = { x: -5, y: -5, width: 1090, height: 460 }
    expect(snapBox(third(210), row(backdrop), 5).dx).toBe(-3)
  })
})

describe('matching sizes', () => {
  const others = [{ x: 0, y: 0, width: 120, height: 90 }]

  it('snaps each free side by itself', () => {
    const size = { width: 117, height: 93 }
    expect(snapSize(size, others, ['width', 'height'], false, 5)).toEqual({
      width: 120,
      height: 90,
    })
    expect(snapSize(size, others, ['width'], false, 5)).toEqual({ width: 120, height: 93 })
    expect(snapSize({ width: 50, height: 50 }, others, ['width', 'height'], false, 5)).toEqual({
      width: 50,
      height: 50,
    })
  })

  it('keeps proportions by following only the closer side', () => {
    const next = snapSize({ width: 116, height: 92 }, others, ['width', 'height'], true, 5)
    expect(next.height).toBe(90)
    expect(next.width / next.height).toBeCloseTo(116 / 92)
  })

  it('marks the sides that match', () => {
    const box = { x: 200, y: 50, width: 120, height: 40 }
    expect(equalSizes(box, others, ['width', 'height'])).toEqual([
      { axis: 'x', from: 200, to: 320, at: 90 },
      { axis: 'x', from: 0, to: 120, at: 90 },
    ])
  })
})
