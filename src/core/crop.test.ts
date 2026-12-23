import { describe, expect, it } from 'vitest'
import { clampCrop, cropSource, panCrop, photoPlacement } from './crop'

const photo = { width: 4000, height: 2000 }
const frame = { width: 100, height: 100 }
const centred = { zoom: 1, focusX: 0.5, focusY: 0.5 }

describe('crop', () => {
  it('covers the frame from the centre by default', () => {
    expect(cropSource(centred, photo, frame)).toEqual({ x: 1000, y: 0, width: 2000, height: 2000 })
  })

  it('never leaves a gap, however far it is panned', () => {
    const panned = panCrop(centred, { x: 9999, y: 9999 }, photo, frame)
    const source = cropSource(panned, photo, frame)
    expect(source.x).toBe(0)
    expect(source.y).toBe(0)
  })

  it('moves the photo with the finger', () => {
    const before = photoPlacement(centred, photo, frame)
    const after = photoPlacement(panCrop(centred, { x: 10, y: 0 }, photo, frame), photo, frame)
    expect(after.x - before.x).toBeCloseTo(10)
  })

  it('follows the finger when the photo is mirrored', () => {
    const plain = panCrop(centred, { x: 10, y: 0 }, photo, frame)
    const mirrored = panCrop(centred, { x: 10, y: 0 }, photo, { ...frame, flipX: true })
    expect(mirrored.focusX - 0.5).toBeCloseTo(0.5 - plain.focusX)
  })

  it('cannot zoom out past covering the frame', () => {
    expect(clampCrop({ ...centred, zoom: 0.2 }, photo, frame).zoom).toBe(1)
  })

  it('still covers after the frame changes shape', () => {
    const edge = panCrop(centred, { x: 9999, y: 0 }, photo, frame)
    const source = cropSource(edge, photo, { width: 400, height: 100 })
    expect(source.x).toBeGreaterThanOrEqual(0)
    expect(source.x + source.width).toBeLessThanOrEqual(photo.width)
  })
})
