import { expect, it } from 'vitest'
import { createPhoto } from './factory'
import { windowOf, withRatio } from './frames'
import type { Mask } from './types'

const place = { x: 0, y: 0, width: 200, height: 260 }

it('leaves room for a polaroid chin below the photo', () => {
  const border = { width: 10, color: '#fff', style: 'solid' as const, chin: 40 }
  expect(windowOf(createPhoto({ ...place, border }))).toEqual({
    ...{ x: -100, y: -130, width: 200, height: 220 },
  })
  // Kept in the draft, but not drawn, when the frame cannot have one.
  expect(windowOf(createPhoto({ ...place, border, mask: 'heart' })).height).toBe(260)
  expect(windowOf(createPhoto({ ...place, border: { ...border, width: 0 } })).height).toBe(260)
})

it.each(['rect', 'film', 'phone'] as Mask[])('gives the window of a %s any ratio', (mask) => {
  const border = { width: 10, color: '#fff', style: 'solid' as const, chin: 40 }
  const photo = createPhoto({ ...place, mask, border })
  for (const ratio of [1, 9 / 16, 16 / 9]) {
    const size = withRatio(photo, ratio)
    const window = windowOf({ ...photo, ...size })
    expect(window.width / window.height).toBeCloseTo(ratio, 3)
    // Choosing it again changes nothing.
    const again = withRatio({ ...photo, ...size }, ratio)
    expect(again.width).toBeCloseTo(size.width, 1)
  }
})
