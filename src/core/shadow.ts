import type { Point } from './geometry'
import type { Shadow } from './types'

/** What turning a shadow on gives: soft, and falling straight down. */
export const DEFAULT_SHADOW: Shadow = {
  color: '#15181a',
  opacity: 0.35,
  blur: 16,
  distance: 8,
  angle: 90,
}

/** How far the shadow moves along the slide. Turning the element does not turn its shadow. */
export function shadowOffset({ distance, angle }: Pick<Shadow, 'distance' | 'angle'>): Point {
  const radians = (angle * Math.PI) / 180
  return { x: distance * Math.cos(radians), y: distance * Math.sin(radians) }
}

/** The furthest a shadow can reach from its element, in any direction. */
export const shadowReach = ({ blur, distance }: Pick<Shadow, 'blur' | 'distance'>): number =>
  blur * 2 + distance
