import type { Adjustments } from './types'

/** Every setting runs from -100 to 100, and 0 leaves the photo as it was. */
export const ADJUSTMENT_LIMIT = 100

export const NO_ADJUSTMENTS: Adjustments = { exposure: 0, contrast: 0, saturation: 0 }

export const isAdjusted = (adjustments: Adjustments): boolean =>
  Object.values(adjustments).some((value) => value !== 0)

/** As shown beside a slider: +20, 0 or −20, with a real minus sign so the digits line up. */
export function signed(value: number): string {
  const rounded = Math.round(value)
  if (rounded === 0) return '0'
  return rounded > 0 ? `+${rounded}` : `−${-rounded}`
}
