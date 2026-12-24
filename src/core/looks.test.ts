import { describe, expect, it } from 'vitest'
import { NO_ADJUSTMENTS } from './adjustments'
import { createDoc, createPhoto, createText } from './factory'
import { isLookOnAll, LOOKS, restylePhotos, settingsOf, styleOf } from './looks'
import type { Look } from './types'

const place = { x: 0, y: 0, width: 10, height: 10 }
const golden: Look = { name: 'golden', intensity: 100 }

describe('settingsOf', () => {
  it('adds the look to what the person chose, and keeps within range', () => {
    const adjustments = { ...NO_ADJUSTMENTS, warmth: 80, exposure: -10 }
    const settings = settingsOf(createPhoto({ ...place, adjustments, look: golden }))
    expect(settings.warmth).toBe(100)
    expect(settings.exposure).toBeCloseTo(LOOKS.golden.exposure! - 10)
  })

  it('scales with intensity, down to nothing', () => {
    const at = (intensity: number) =>
      settingsOf(createPhoto({ ...place, look: { name: 'golden', intensity } }))
    expect(at(50).warmth).toBeCloseTo(LOOKS.golden.warmth! / 2)
    for (const value of Object.values(at(0))) expect(value).toBeCloseTo(0)
  })

  it('stays black and white however much saturation is added', () => {
    const adjustments = { ...NO_ADJUSTMENTS, saturation: 100 }
    const look: Look = { name: 'mono', intensity: 100 }
    expect(settingsOf(createPhoto({ ...place, adjustments, look })).saturation).toBe(-100)
  })
})

it('puts one look on every photo, keeping their own adjustments', () => {
  const adjustments = { ...NO_ADJUSTMENTS, exposure: 30 }
  const doc = createDoc({
    elements: [
      createPhoto({ ...place, assetId: 'a', adjustments }),
      createPhoto(place),
      createPhoto({ ...place, locked: true }),
      createText(place),
    ],
  })
  expect(isLookOnAll(doc, golden)).toBe(false)
  const styled = restylePhotos(doc, { look: golden })
  expect(styled.elements[0]).toMatchObject({ look: golden, adjustments })
  expect(styled.elements[1]).toMatchObject({ look: golden })
  // Locked photos and other things are untouched.
  expect(styled.elements.slice(2)).toEqual(doc.elements.slice(2))
  expect(isLookOnAll(styled, golden)).toBe(true)
  expect(isLookOnAll(styled, { ...golden, intensity: 50 })).toBe(false)
})

it('pastes a whole style onto the chosen photos only', () => {
  const adjustments = { ...NO_ADJUSTMENTS, grain: 40 }
  const source = createPhoto({ ...place, adjustments, look: golden })
  const [a, b] = [createPhoto(place), createPhoto(place)]
  const doc = restylePhotos(createDoc({ elements: [a, b] }), styleOf(source), [b.id])
  expect(doc.elements).toEqual([a, { ...b, adjustments, look: golden }])
})
