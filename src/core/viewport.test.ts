import { describe, expect, it } from 'vitest'
import { edgeScrollSpeed, fitRegion, zoomAt } from './viewport'

it('keeps the point under the fingers still while zooming', () => {
  const before = { x: 40, y: -20, scale: 1 }
  const at = { x: 200, y: 150 }
  const after = zoomAt(before, at, 2.5)
  expect((at.x - after.x) / after.scale).toBeCloseTo((at.x - before.x) / before.scale)
  expect((at.y - after.y) / after.scale).toBeCloseTo((at.y - before.y) / before.scale)
})

it('centres a region with its margin', () => {
  const view = fitRegion(
    { x: 360, y: 0, width: 360, height: 450 },
    { width: 400, height: 1000 },
    20,
  )
  expect(view.scale).toBe(1)
  expect(view.x + 540).toBe(200)
})

describe('edgeScrollSpeed', () => {
  // Five slides at 1:1 on a 400 px screen, scrolled to somewhere in the middle.
  const view = { x: -500, y: 0, scale: 1 }
  const speed = (at: number, from = 200, viewport = view) =>
    edgeScrollSpeed(at, from, viewport, 1800, 400)

  it('pans towards the side the drag is held at, faster nearer the edge', () => {
    expect(speed(200)).toBe(0)
    expect(speed(380)).toBeLessThan(speed(350))
    expect(speed(350)).toBeLessThan(0)
    expect(speed(10)).toBeGreaterThan(speed(50))
    expect(speed(50)).toBeGreaterThan(0)
    // Off the screen entirely, as a mouse can be.
    expect(speed(-500)).toBe(speed(0))
  })

  it('does nothing for something picked up near the edge until it is pushed further', () => {
    expect(speed(380, 380)).toBe(0)
    expect(speed(395, 380)).toBeLessThan(0)
    // Moving away from the edge.
    expect(speed(370, 390)).toBe(0)
  })

  it('stops at the ends of the artboard', () => {
    expect(speed(10, 200, { ...view, x: 30 })).toBe(0)
    expect(speed(390, 200, { ...view, x: -1430 })).toBe(0)
  })
})
