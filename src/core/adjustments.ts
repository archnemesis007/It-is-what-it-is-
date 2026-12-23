import type { Adjustments } from './types'

export const NO_ADJUSTMENTS: Adjustments = {
  exposure: 0,
  brightness: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  saturation: 0,
  vibrance: 0,
  warmth: 0,
  tint: 0,
  fade: 0,
  grain: 0,
  vignette: 0,
  sharpen: 0,
  blur: 0,
}

export const isAdjusted = (adjustments: Adjustments): boolean =>
  Object.values(adjustments).some((value) => value !== 0)

/** As shown beside a slider: +20, 0 or −20, with a real minus sign so the digits line up. */
export function signed(value: number): string {
  const rounded = Math.round(value)
  if (rounded === 0) return '0'
  return rounded > 0 ? `+${rounded}` : `−${-rounded}`
}
