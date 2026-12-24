import { describe, expect, it } from 'vitest'
import { assetIdsIn, autoFill, flipPhoto, moveLayers, moveLayerTo, quarterTurn } from './elements'
import { createDoc, createPhoto } from './factory'

const frame = (id: string, x: number, y: number) => createPhoto({ id, x, y, width: 50, height: 50 })

describe('autoFill', () => {
  // Painted in a different order from how they read.
  const doc = createDoc({
    elements: [frame('third', 500, 50), frame('second', 100, 300), frame('first', 200, 50)],
  })

  it('fills frames in reading order, not paint order', () => {
    const { doc: filled } = autoFill(doc, ['p1', 'p2', 'p3'])
    const byFrame = Object.fromEntries(
      filled.elements.map((element) => [element.id, element.type === 'photo' && element.assetId]),
    )
    expect(byFrame).toEqual({ first: 'p1', second: 'p2', third: 'p3' })
  })

  it('returns photos that did not fit and leaves unfilled frames empty', () => {
    expect(autoFill(doc, ['a', 'b', 'c', 'd', 'e']).leftover).toEqual(['d', 'e'])
    expect(assetIdsIn(autoFill(doc, ['a']).doc)).toEqual(['a'])
  })
})

it('does not fill hidden frames', () => {
  const doc = createDoc({
    elements: [{ ...frame('a', 100, 50), hidden: true }, frame('b', 500, 50)],
  })
  expect(autoFill(doc, ['p1', 'p2']).leftover).toEqual(['p2'])
})

describe('moveLayers', () => {
  const doc = createDoc({ elements: ['a', 'b', 'c'].map((id) => frame(id, 0, 0)) })
  const order = (move: Parameters<typeof moveLayers>[2]) =>
    moveLayers(doc, ['b'], move)
      .elements.map(({ id }) => id)
      .join('')

  it('reorders by paint order', () => {
    expect(order('front')).toBe('acb')
    expect(order('backward')).toBe('bac')
    expect(order('back')).toBe('bac')
    expect(moveLayers(doc, ['c'], 'forward')).toBe(doc)
  })

  it('moves to an exact place, ignoring places that do not exist', () => {
    const ids = (to: number) =>
      moveLayerTo(doc, 'a', to)
        .elements.map(({ id }) => id)
        .join('')
    expect(ids(2)).toBe('bca')
    expect(ids(1)).toBe('bac')
    expect(moveLayerTo(doc, 'a', 3)).toBe(doc)
    expect(moveLayerTo(doc, 'missing', 1)).toBe(doc)
  })
})

it('flips a photo the way it looks, even on its side', () => {
  const photo = createPhoto({ x: 0, y: 0, width: 40, height: 20 })
  const leaning = createPhoto({ ...photo, crop: { angle: 7 } })
  expect(flipPhoto(leaning, true)).toMatchObject({ flipX: true, crop: { angle: -7 } })
  expect(flipPhoto(photo, true)).toEqual({ flipX: true })
  expect(flipPhoto({ ...photo, flipX: true, rotation: 8 }, true)).toEqual({ flipX: false })
  expect(flipPhoto({ ...photo, rotation: -90 }, true)).toEqual({ flipY: true })
  expect(flipPhoto({ ...photo, rotation: 90 }, false)).toEqual({ flipX: true })
})

it('comes back to the start after four quarter turns', () => {
  let photo = createPhoto({ x: 0, y: 0, width: 40, height: 20, rotation: 10 })
  const turns = [1, 2, 3, 4].map(() => {
    photo = { ...photo, rotation: quarterTurn(photo) }
    return photo.rotation
  })
  expect(turns).toEqual([100, -170, -80, 10])
})
