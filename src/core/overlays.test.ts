import { describe, expect, it } from 'vitest'
import { createDoc, createOverlay } from './factory'
import { covering, findOverlay, OVERLAY_CATEGORIES, overlayAt, OVERLAYS } from './overlays'
import { changeRatio, deleteSlide, insertSlide, moveSlide } from './slides'
import type { OverlayElement } from './types'

const doc = createDoc({ slideCount: 3 })
const whole = (patch: Partial<OverlayElement> = {}) =>
  createOverlay({ id: 'whole', overlay: 'leak-warm', ...covering(doc, null), ...patch })

it('has something in every category, each with its own name', () => {
  const all = Object.values(OVERLAYS)
  expect(new Set(all.map(({ category }) => category))).toEqual(new Set(OVERLAY_CATEGORIES))
  expect(new Set(all.map(({ name }) => name)).size).toBe(all.length)
  expect(findOverlay('from-a-newer-version')).toBeUndefined()
  expect(findOverlay('toString')).toBeUndefined()
})

it('starts light on Screen, and shade and paper on Multiply', () => {
  for (const { category, blend } of Object.values(OVERLAYS)) {
    if (category === 'Light') expect(blend).toBe('screen')
    if (category === 'Shadows' || category === 'Paper') expect(blend).toBe('multiply')
  }
  expect(whole()).toMatchObject({ blend: 'screen', opacity: 0.9, colors: ['#ff7a2a', '#e0243a'] })
})

it('covers one slide or all of them', () => {
  expect(covering(doc, 1)).toEqual({ x: 540, y: 225, width: 360, height: 450, rotation: 0 })
  expect(covering(doc, null)).toEqual({ x: 540, y: 225, width: 1080, height: 450, rotation: 0 })
})

describe('an overlay over all the slides', () => {
  const only = (next: typeof doc) => next.elements[0]!
  const covered = { ...doc, elements: [whole()] }
  it('still covers them all after a slide is added, removed or moved', () => {
    for (const next of [
      insertSlide(covered, 1),
      insertSlide(covered, 3),
      deleteSlide(covered, 0),
      moveSlide(covered, 1, 0),
    ]) {
      expect(only(next)).toMatchObject(covering(next, null))
    }
  })
  it('still covers them from top to bottom in another shape', () => {
    const next = changeRatio(covered, '9:16')
    expect(only(next)).toMatchObject(covering(next, null))
  })
})

describe('overlayAt', () => {
  const find = (...elements: OverlayElement[]) => overlayAt({ ...doc, elements }, { x: 400, y: 30 })
  it('finds the one in front, leaving out any that are locked or hidden', () => {
    expect(find(whole(), whole({ id: 'front' }))?.id).toBe('front')
    expect(find(whole(), whole({ id: 'front', locked: true }))?.id).toBe('whole')
    expect(find(whole({ hidden: true }))).toBeUndefined()
  })
  it('allows for turning', () => {
    const slim = { x: 400, y: 225, width: 40, height: 420 }
    expect(find(whole(slim))).toBeDefined()
    expect(find(whole({ ...slim, rotation: 90 }))).toBeUndefined()
  })
})
