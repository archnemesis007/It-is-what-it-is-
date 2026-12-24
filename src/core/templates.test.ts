import { expect, it } from 'vitest'
import { createDoc, createPhoto, createShape } from './factory'
import { gradientSlice, stopsOf } from './gradients'
import { appendDoc, canAppend, matchesSearch, withoutPhotos } from './templates'
import type { GradientBackground } from './types'

const shape = (x: number) => createShape({ x, y: 225, width: 50, height: 50 })
const red = { type: 'solid', color: '#ff0000' } as const
const gradient: GradientBackground = {
  type: 'gradient',
  stops: ['#000000', '#ffffff'],
  angle: 0,
}

it('adds slides at the end, with their own background and in the shape of the draft', () => {
  const doc = createDoc({ slideCount: 2, elements: [shape(100)] })
  const added = createDoc({
    ...{ slideCount: 3, ratio: '1:1', background: red },
    elements: [
      { ...shape(400), y: 180, group: 'a' },
      { ...shape(500), group: 'a' },
    ],
  })
  const result = appendDoc(doc, added)
  expect(result).toMatchObject({ ratio: '4:5', background: doc.background })
  expect(result.slides.map(({ background }) => background)).toEqual([undefined, undefined, red, red, red]) // prettier-ignore
  const [first, second, third] = result.elements
  expect(first).toBe(doc.elements[0])
  // In the middle of its square, so in the middle of a taller slide.
  expect(second).toMatchObject({ x: 1120, y: 225 })
  // Adding it twice must not join the two copies.
  expect(second!.group).toBe(third!.group)
  expect(second!.group).not.toBe('a')
  expect(second!.id).not.toBe(added.elements[0]!.id)
})

it('takes the place of empty slides', () => {
  const added = createDoc({ slideCount: 20, background: red, elements: [shape(400)] })
  const result = appendDoc(createDoc({ ratio: '9:16' }), added)
  expect(result).toMatchObject({ ratio: '9:16', background: red })
  expect(result.slides).toHaveLength(20)
})

it('does not add more slides than there can be, or to a grid', () => {
  const full = createDoc({ slideCount: 18, elements: [shape(100)] })
  expect(canAppend(full, createDoc({ slideCount: 2 }))).toBe(true)
  expect(canAppend(full, createDoc({ slideCount: 3 }))).toBe(false)
  expect(appendDoc(full, createDoc({ slideCount: 3 }))).toBe(full)
  expect(canAppend(createDoc({ mode: 'grid' }), createDoc())).toBe(false)
})

it('splits a gradient so that slides still join up', () => {
  const size = { width: 360, height: 450 }
  for (const angle of [0, 180]) {
    const slices = [0, 1, 2].map((i) => gradientSlice({ ...gradient, angle }, i, 3, size))
    const ends = slices.map((slice) => {
      const stops = stopsOf(slice)
      return [stops[0]!, stops.at(-1)!].map(({ color }) => color)
    })
    if (angle) ends.forEach((pair) => pair.reverse())
    expect(ends[0]![1]).toBe(ends[1]![0])
    expect(ends[1]![1]).toBe(ends[2]![0])
    expect([ends[0]![0], ends[2]![1]].toSorted()).toEqual(['#000000', '#ffffff'])
  }
  // From top to bottom, every slide looks the same already.
  const down = { ...gradient, angle: 90 }
  expect(stopsOf(gradientSlice(down, 1, 3, size)).map(({ color }) => color)).toEqual(gradient.stops)
})

it('empties the frames and leaves everything else', () => {
  const photo = createPhoto({ x: 1, y: 2, width: 3, height: 4, assetId: 'a', crop: { zoom: 2 } })
  const doc = createDoc({ elements: [photo, shape(9)] })
  const [empty, other] = withoutPhotos(doc).elements
  expect(empty).toMatchObject({ assetId: null, crop: { zoom: 1 }, width: 3 })
  expect(other).toBe(doc.elements[1])
})

it('finds templates by any words, in any order', () => {
  const about = ['Café mornings', 'Travel', undefined, '4:5']
  for (const search of ['', '  ', 'cafe', 'TRAVEL morn', '4:5']) {
    expect(matchesSearch(search, about)).toBe(true)
  }
  expect(matchesSearch('cafe night', about)).toBe(false)
})
