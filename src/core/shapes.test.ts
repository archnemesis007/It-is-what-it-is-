import { expect, it } from 'vitest'
import { toFrame } from './elements'
import { createShape } from './factory'
import { LINES, SHAPES, withShape } from './shapes'

const square = createShape({ x: 100, y: 90, width: 80, height: 60, rotation: 20, fill: '#d1495b' })

it('turns any shape but a line into an empty frame that looks the same', () => {
  for (const { name } of SHAPES) {
    const frame = toFrame({ ...square, shape: name, border: { ...square.border, width: 4 } })!
    expect(frame).toMatchObject({
      ...{ type: 'photo', id: square.id, assetId: null, mask: name, placeholder: '#d1495b' },
      ...{ x: 100, y: 90, width: 80, height: 60, rotation: 20, border: { width: 4 } },
    })
    // What belongs only to a shape must not be left on a photo.
    expect(Object.keys(frame)).not.toContain('fill')
    expect(Object.keys(frame)).not.toContain('shape')
  }
  for (const { name } of LINES) expect(toFrame({ ...square, shape: name })).toBeNull()
})

it('gives lines and shapes a size that suits them', () => {
  const line = { ...square, ...withShape(square, 'line') }
  expect(line).toMatchObject({ shape: 'line', width: 120, height: 3 })
  expect({ ...line, ...withShape(line, 'heart') }).toMatchObject({ width: 120, height: 120 })
  // Stretched by hand, so left alone. A square one becomes a real half circle, and back.
  expect(withShape(square, 'star')).toEqual({ shape: 'star' })
  const half = withShape({ ...square, height: 80 }, 'half')
  expect(half).toEqual({ shape: 'half', height: 40 })
  expect(withShape({ ...square, ...half }, 'star')).toEqual({ shape: 'star', height: 80 })
})

it('keeps a line visible when an outline becomes one', () => {
  const outline = {
    ...square,
    fill: null,
    border: { ...square.border, width: 3, color: '#0077cc' },
  }
  expect(withShape(outline, 'line-arrow').fill).toBe('#0077cc')
})
