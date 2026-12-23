import { describe, expect, it } from 'vitest'
import { createDoc, createPhoto, createShape } from './factory'
import { changeRatio, deleteSlide, duplicateSlide, insertSlide, moveSlide } from './slides'
import { MAX_SLIDES, type Doc } from './types'

const photo = (id: string, x: number, width = 100) =>
  createPhoto({ id, x, y: 225, width, height: 100 })

/** Three slides: a on 1, "seam" centred on 2 but reaching into 3, c on 3. */
const doc = (): Doc =>
  createDoc({
    slideCount: 3,
    elements: [photo('a', 180), photo('seam', 700, 300), photo('c', 1000)],
  })

const positions = (value: Doc) => Object.fromEntries(value.elements.map(({ id, x }) => [id, x]))

describe('slide operations', () => {
  it('shifts everything after an inserted slide', () => {
    const next = insertSlide(doc(), 1)
    expect(next.slides).toHaveLength(4)
    expect(positions(next)).toEqual({ a: 180, seam: 1060, c: 1360 })
  })

  it('leaves elements alone when adding at the end', () => {
    expect(positions(insertSlide(doc(), 3))).toEqual(positions(doc()))
  })

  it('deletes only elements centred on the slide and closes the gap', () => {
    expect(positions(deleteSlide(doc(), 1))).toEqual({ a: 180, c: 640 })
  })

  it('never deletes the last slide', () => {
    const single = createDoc({ slideCount: 1 })
    expect(deleteSlide(single, 0)).toBe(single)
  })

  it('duplicates a slide with fresh ids and its background', () => {
    const source = doc()
    source.slides[1]!.background = { type: 'solid', color: '#ff0000' }
    const next = duplicateSlide(source, 1)
    expect(next.elements.map(({ x }) => x)).toEqual([180, 700, 1360, 1060])
    expect(new Set(next.elements.map(({ id }) => id)).size).toBe(4)
    expect(next.slides[2]!.background).toEqual({ type: 'solid', color: '#ff0000' })
    expect(new Set(next.slides.map(({ id }) => id)).size).toBe(4)
  })

  it('moves a slide with its elements and shuffles the ones between', () => {
    const source = doc()
    const next = moveSlide(source, 0, 2)
    expect(next.slides.map(({ id }) => id)).toEqual([1, 2, 0].map((i) => source.slides[i]!.id))
    expect(positions(next)).toEqual({ a: 900, seam: 340, c: 640 })
  })

  it('stops at the Instagram slide limit', () => {
    const full = createDoc({ slideCount: MAX_SLIDES })
    expect(insertSlide(full, 0)).toBe(full)
    expect(duplicateSlide(full, 0)).toBe(full)
  })

  it('keeps elements vertically centred when the ratio changes', () => {
    const story = changeRatio(doc(), '9:16')
    expect(story.elements[0]!.y).toBe(320)
    expect(changeRatio(story, '4:5').elements).toEqual(doc().elements)
  })
})

describe('panoramas', () => {
  const strip = (init: Partial<ReturnType<typeof createShape>> = {}) =>
    createShape({ id: 'strip', x: 540, y: 225, width: 1080, height: 40, ...init })
  const withStrip = (init = {}) => createDoc({ slideCount: 3, elements: [strip(init)] })
  const ends = (value: Doc) => {
    const { x, width } = value.elements.find(({ id }) => id === 'strip')!
    return [x - width / 2, x + width / 2]
  }

  it('stretches a strip across a slide added in the middle or at the end', () => {
    expect(ends(insertSlide(withStrip(), 1))).toEqual([0, 1440])
    expect(ends(insertSlide(withStrip(), 3))).toEqual([0, 1440])
    // Ends that hang over the edge keep the same overhang.
    expect(ends(insertSlide(withStrip({ width: 1240 }), 3))).toEqual([-80, 1520])
  })

  it('leaves it alone, or moves it whole, when the change is outside it', () => {
    const short = { x: 360, width: 720 }
    expect(ends(insertSlide(withStrip(short), 2))).toEqual([0, 720])
    expect(ends(insertSlide(withStrip(short), 0))).toEqual([360, 1080])
    expect(ends(deleteSlide(withStrip(short), 2))).toEqual([0, 720])
  })

  it('shrinks it when a slide is deleted, and adding then deleting changes nothing', () => {
    for (const index of [0, 1, 2]) expect(ends(deleteSlide(withStrip(), index))).toEqual([0, 720])
    const tilted = withStrip({ rotation: -2.2, width: 1240 })
    for (const index of [1, 2, 3]) {
      const back = deleteSlide(insertSlide(tilted, index), index).elements[0]!
      for (const key of ['x', 'y', 'width'] as const) {
        expect(back[key]).toBeCloseTo(tilted.elements[0]![key], 6)
      }
    }
  })

  it('keeps a tilted strip in line with what was already there when adding at the end', () => {
    const heightAt = (value: Doc, x: number) => {
      const it = value.elements[0]!
      return it.y + Math.tan((it.rotation * Math.PI) / 180) * (x - it.x)
    }
    const tilted = withStrip({ rotation: -5 })
    expect(heightAt(insertSlide(tilted, 3), 100)).toBeCloseTo(heightAt(tilted, 100), 6)
  })

  it('does not recrop a finished panorama photo when a slide is added after it', () => {
    const wide = createDoc({ slideCount: 3, elements: [photo('strip', 540, 1080)] })
    expect(insertSlide(wide, 3).elements).toEqual(wide.elements)
    expect(ends(insertSlide(wide, 1))).toEqual([0, 1440])
  })

  it('stretches rather than copies when a slide is duplicated', () => {
    const next = duplicateSlide(withStrip(), 2)
    expect(next.elements).toHaveLength(1)
    expect(ends(next)).toEqual([0, 1440])
  })

  it('stays put when slides are reordered in front of it', () => {
    expect(ends(moveSlide(withStrip(), 0, 2))).toEqual([0, 1080])
  })
})

it('keeps a group together, and gives a duplicated slide a group of its own', () => {
  // Either side of the cut between slides 1 and 2, with the middle of the pair on slide 2.
  const pair = createDoc({
    slideCount: 3,
    elements: [
      { ...photo('left', 300), group: 'g' },
      { ...photo('right', 500), group: 'g' },
    ],
  })
  expect(positions(moveSlide(pair, 1, 2))).toEqual({ left: 660, right: 860 })
  expect(positions(insertSlide(pair, 1))).toEqual({ left: 660, right: 860 })
  expect(deleteSlide(pair, 1).elements).toEqual([])
  const groups = duplicateSlide(pair, 1).elements.map(({ group }) => group)
  expect(groups.slice(0, 2)).toEqual(['g', 'g'])
  expect(groups[2]).toBe(groups[3])
  expect(groups[2]).not.toBe('g')
})
