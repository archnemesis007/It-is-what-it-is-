import { expect, it } from 'vitest'
import { createDoc } from './factory'
import { coveredAreas } from './safeZones'

it('marks what a profile trims from the first slide', () => {
  // 4:5 keeps 337.5 of 360 at 3:4, so 11.25 goes from each side: 34 px of the export.
  expect(coveredAreas(createDoc({ ratio: '4:5' }))).toEqual([
    { x: 0, y: 0, width: 11.25, height: 450 },
    { x: 348.75, y: 0, width: 11.25, height: 450 },
  ])
  expect(coveredAreas(createDoc({ ratio: '1:1' })).map(({ width }) => width)).toEqual([45, 45])
})

it('has nothing to mark when the shape already fits', () => {
  expect(coveredAreas(createDoc({ ratio: '3:4' }))).toEqual([])
  expect(coveredAreas(createDoc({ mode: 'grid', ratio: '3:4', rows: 2 }))).toEqual([])
})

it('marks the top and bottom of every story', () => {
  const [top, bottom] = coveredAreas(createDoc({ ratio: '9:16', slideCount: 2 }))
  expect(top).toMatchObject({ x: 0, y: 0, width: 720 })
  expect(top!.height).toBeCloseTo(89.6)
  expect(bottom!.y + bottom!.height).toBeCloseTo(640)
  expect(bottom!.height).toBeCloseTo(128)
})
