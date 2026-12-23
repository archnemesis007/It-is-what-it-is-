import { expect, it } from 'vitest'
import { isAdjusted, NO_ADJUSTMENTS, signed } from './adjustments'

it('knows when a photo can be drawn as it is', () => {
  expect(isAdjusted(NO_ADJUSTMENTS)).toBe(false)
  expect(isAdjusted({ ...NO_ADJUSTMENTS, contrast: -1 })).toBe(true)
})

it('shows which way a setting goes', () => {
  expect([20, 0, -0.4, -20].map(signed)).toEqual(['+20', '0', '0', '−20'])
})
