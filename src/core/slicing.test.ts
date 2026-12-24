import { describe, expect, it } from 'vitest'
import { createDoc, createPhoto } from './factory'
import { elementsIn, slicesOf } from './slicing'
import { EXPORT_SCALE } from './types'

describe('slicesOf', () => {
  it('cuts a carousel left to right at 1080 x 1350', () => {
    const slices = slicesOf(createDoc({ slideCount: 3 }))
    expect(slices.map(({ x, order }) => [x, order])).toEqual([
      [0, 1],
      [360, 2],
      [720, 3],
    ])
    expect(slices[0]!.width * EXPORT_SCALE).toBe(1080)
    expect(slices[0]!.height * EXPORT_SCALE).toBe(1350)
  })

  it('numbers a grid from bottom right, so posting in order builds the picture', () => {
    const slices = slicesOf(createDoc({ mode: 'grid', ratio: '3:4', slideCount: 3, rows: 2 }))
    expect(slices[0]).toMatchObject({ x: 720, y: 480, order: 1 })
    expect(slices.at(-1)).toMatchObject({ x: 0, y: 0, order: 6 })
  })
})

describe('elementsIn', () => {
  const [first, second, third] = slicesOf(createDoc({ slideCount: 3 }))

  it('finds a seam-spanning element from both sides', () => {
    const doc = createDoc({
      elements: [createPhoto({ x: 360, y: 200, width: 100, height: 100 })],
    })
    expect(elementsIn(doc, first!)).toHaveLength(1)
    expect(elementsIn(doc, second!)).toHaveLength(1)
    expect(elementsIn(doc, third!)).toHaveLength(0)
  })

  it('leaves out hidden elements', () => {
    const doc = createDoc({
      elements: [createPhoto({ x: 100, y: 200, width: 100, height: 100, hidden: true })],
    })
    expect(elementsIn(doc, first!)).toEqual([])
  })

  it('counts a shadow that falls across a seam', () => {
    const shadow = { color: '#000000', opacity: 1, blur: 20, distance: 0, angle: 90 }
    const doc = createDoc({
      elements: [createPhoto({ x: 300, y: 200, width: 100, height: 100, shadow })],
    })
    expect(elementsIn(doc, second!)).toHaveLength(1)
  })
})
