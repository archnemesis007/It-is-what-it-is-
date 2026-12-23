import { describe, expect, it } from 'vitest'
import { duplicateElements } from './elements'
import { createDoc, createPhoto } from './factory'
import {
  alignElements,
  elementsTouching,
  groupElements,
  isOneGroup,
  moveElements,
  spaceEvenly,
  ungroupElements,
  withGroups,
} from './groups'
import type { Doc, PhotoElement } from './types'

const box = (id: string, x: number, width: number, init: Partial<PhotoElement> = {}) =>
  createPhoto({ id, x, y: 100, width, height: 40, ...init })

const xs = (doc: Doc) => doc.elements.map(({ x }) => x)
const ids = ['a', 'b', 'c']

/** Edges: a 0 to 40, b 50 to 110, c 280 to 300. */
const three = (init: Partial<PhotoElement> = {}) =>
  createDoc({ elements: [box('a', 20, 40), box('b', 80, 60, init), box('c', 290, 20)] })

describe('groups', () => {
  it('selects the whole group from any member', () => {
    const doc = groupElements(three(), ['a', 'c'])
    expect(withGroups(doc, ['c'])).toEqual(['a', 'c'])
    expect(withGroups(doc, ['b'])).toEqual(['b'])
    expect(isOneGroup(doc, ['a', 'c'])).toBe(true)
    expect(isOneGroup(doc, ids)).toBe(false)
    expect(isOneGroup(doc, ['a'])).toBe(false)
    expect(isOneGroup(ungroupElements(doc, ['a', 'c']), ['a', 'c'])).toBe(false)
  })

  it('gives copies their own group, and a lone copy none', () => {
    const doc = groupElements(three(), ['a', 'c'])
    const pair = duplicateElements(doc, ['a', 'c'])
    expect(isOneGroup(pair.doc, pair.ids)).toBe(true)
    expect(isOneGroup(pair.doc, ['a', 'c'])).toBe(true)
    const lone = duplicateElements(doc, ['a'])
    expect(lone.doc.elements.find(({ id }) => id === lone.ids[0])!.group).toBeNull()
  })
})

describe('aligning and spacing', () => {
  it('lines up edges and centres with the box around them all', () => {
    expect(xs(alignElements(three(), ids, 'left'))).toEqual([20, 30, 10])
    expect(xs(alignElements(three(), ids, 'centre'))).toEqual([150, 150, 150])
    expect(xs(alignElements(three(), ids, 'right'))).toEqual([280, 270, 290])
  })

  it('makes the gaps equal without moving the outer two', () => {
    // 240 between a and c, less 60 for b, leaves two gaps of 90.
    expect(xs(spaceEvenly(three(), ids, 'x'))).toEqual([20, 160, 290])
    expect(spaceEvenly(three(), ['a', 'b'], 'x').elements).toEqual(three().elements)
  })

  it('moves a group as one, but lines up its members when it is all there is', () => {
    const doc = groupElements(three(), ['a', 'b'])
    expect(xs(alignElements(doc, ids, 'right'))).toEqual([210, 270, 290])
    expect(xs(alignElements(doc, ['a', 'b'], 'left'))).toEqual([20, 30, 290])
  })

  it('never moves what is locked', () => {
    expect(xs(moveElements(three({ locked: true }), ids, 5, 0))).toEqual([25, 80, 295])
    expect(xs(alignElements(three({ locked: true }), ids, 'left'))).toEqual([20, 80, 10])
  })
})

it('a selection box takes what it touches, but not the backdrop it was drawn on', () => {
  const doc = createDoc({
    elements: [
      box('backdrop', 180, 360, { height: 400 }),
      box('in', 100, 40),
      box('edge', 160, 40),
      box('out', 260, 40),
      box('locked', 100, 40, { locked: true }),
      box('hidden', 100, 40, { hidden: true }),
    ],
  })
  expect(elementsTouching(doc, { x: 60, y: 60, width: 90, height: 60 })).toEqual(['in', 'edge'])
})
