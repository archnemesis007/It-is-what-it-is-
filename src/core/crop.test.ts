import { describe, expect, it } from 'vitest'
import { clampCrop, cropWindow, DEFAULT_CROP, panCrop, photoPlacement } from './crop'

const photo = { width: 4000, height: 2000 }
const frame = { width: 100, height: 100 }
const centred = DEFAULT_CROP
const sourceOf = (...args: Parameters<typeof cropWindow>) => cropWindow(...args).source

describe('crop', () => {
  it('covers the frame from the centre by default', () => {
    expect(sourceOf(centred, photo, frame)).toEqual({ x: 1000, y: 0, width: 2000, height: 2000 })
  })

  it('never leaves a gap, however far it is panned', () => {
    const panned = panCrop(centred, { x: 9999, y: 9999 }, photo, frame)
    const source = sourceOf(panned, photo, frame)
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
    const mirrored = panCrop(centred, { x: 10, y: 0 }, photo, frame, { flipX: true })
    expect(mirrored.focusX - 0.5).toBeCloseTo(0.5 - plain.focusX)
  })

  it('cannot zoom out past covering the frame', () => {
    expect(clampCrop({ ...centred, zoom: 0.2 }, photo, frame).zoom).toBe(1)
  })

  it('still covers after the frame changes shape', () => {
    const edge = panCrop(centred, { x: 9999, y: 0 }, photo, frame)
    const source = sourceOf(edge, photo, { width: 400, height: 100 })
    expect(source.x).toBeGreaterThanOrEqual(0)
    expect(source.x + source.width).toBeLessThanOrEqual(photo.width)
  })

  /** Whether each corner of the frame has photo under it. */
  const covered = (crop: typeof centred, size: typeof frame) =>
    [-1, 1].flatMap((x) =>
      [-1, 1].map((y) => {
        const angle = (-crop.angle * Math.PI) / 180
        const corner = { x: (x * size.width) / 2, y: (y * size.height) / 2 }
        const at = {
          x: corner.x * Math.cos(angle) - corner.y * Math.sin(angle),
          y: corner.x * Math.sin(angle) + corner.y * Math.cos(angle),
        }
        const whole = photoPlacement(crop, photo, size)
        const near = 1e-6
        return (
          at.x >= whole.x - near &&
          at.y >= whole.y - near &&
          at.x <= whole.x + whole.width + near &&
          at.y <= whole.y + whole.height + near
        )
      }),
    )

  it('shows no empty corners at any angle, wherever it is panned', () => {
    for (const size of [frame, { width: 90, height: 160 }, { width: 300, height: 100 }]) {
      for (const angle of [-45, -10, 0, 3, 10, 45]) {
        for (const push of [-9999, 0, 9999]) {
          const crop = panCrop({ ...centred, angle }, { x: push, y: push / 2 }, photo, size)
          expect(covered(crop, size)).toEqual([true, true, true, true])
        }
      }
    }
  })

  it('zooms in no further than straightening needs', () => {
    const scale = photoPlacement({ ...centred, angle: 10 }, photo, frame).height / frame.height
    expect(scale).toBeCloseTo(Math.cos(Math.PI / 18) + Math.sin(Math.PI / 18))
  })

  it('moves a turned photo with the finger', () => {
    const turned = { ...centred, angle: 30, zoom: 3 }
    const [before, after] = [turned, panCrop(turned, { x: 10, y: 0 }, photo, frame)].map((crop) =>
      photoPlacement(crop, photo, frame),
    )
    const moved = { x: after!.x - before!.x, y: after!.y - before!.y }
    // The same 10 px, seen from the photo's own tilted axes.
    expect(moved.x).toBeCloseTo(10 * Math.cos(Math.PI / 6))
    expect(moved.y).toBeCloseTo(-10 * Math.sin(Math.PI / 6))
  })

  it('fits the whole photo inside the frame', () => {
    const { source, place } = cropWindow({ ...centred, fit: true }, photo, frame)
    expect(source).toEqual({ x: 0, y: 0, ...photo })
    expect(place).toEqual({ x: -50, y: -25, width: 100, height: 50 })
  })
})
