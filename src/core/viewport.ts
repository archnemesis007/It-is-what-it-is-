import { clamp, type Point } from './geometry'

/** Where the artboard sits on screen: screen = artboard * scale + (x, y). */
export interface Viewport {
  x: number
  y: number
  scale: number
}

interface Size {
  width: number
  height: number
}

export const MIN_ZOOM = 0.04
export const MAX_ZOOM = 6

/** Changes the zoom while keeping the artboard point under `at` still. */
export function zoomAt(viewport: Viewport, at: Point, nextScale: number): Viewport {
  const scale = clamp(nextScale, MIN_ZOOM, MAX_ZOOM)
  const ratio = scale / viewport.scale
  return { scale, x: at.x - (at.x - viewport.x) * ratio, y: at.y - (at.y - viewport.y) * ratio }
}

/** Centres a region of the artboard in the screen with a margin around it. */
export function fitRegion(
  region: { x: number; y: number; width: number; height: number },
  screen: Size,
  margin: number,
): Viewport {
  const scale = clamp(
    Math.min(
      (screen.width - margin * 2) / region.width,
      (screen.height - margin * 2) / region.height,
    ),
    MIN_ZOOM,
    MAX_ZOOM,
  )
  return {
    scale,
    x: screen.width / 2 - (region.x + region.width / 2) * scale,
    y: screen.height / 2 - (region.y + region.height / 2) * scale,
  }
}

/** How close to the side of the screen a drag has to get before the canvas follows. */
const EDGE = 56
/** Artboard margin left showing once there is nothing more to scroll to. */
const EDGE_MARGIN = 24

/**
 * How far to pan sideways while something is dragged at screen position `at`, in px per second.
 * Positive brings what is to the left into view. `from` is where the drag began: picking up something
 * that already sits near the edge must not make the canvas run away.
 */
export function edgeScrollSpeed(
  at: number,
  from: number,
  viewport: Viewport,
  artboardWidth: number,
  screenWidth: number,
): number {
  const speed = (depth: number) => 150 + 850 * clamp(depth / EDGE, 0, 1)
  const right = viewport.x + artboardWidth * viewport.scale
  if (at < EDGE && at < from - 10 && viewport.x < EDGE_MARGIN) return speed(EDGE - at)
  const fromRight = screenWidth - at
  if (fromRight < EDGE && at > from + 10 && right > screenWidth - EDGE_MARGIN) {
    return -speed(EDGE - fromRight)
  }
  return 0
}

/** Stops the artboard from being dragged out of sight. */
export function keepVisible(viewport: Viewport, artboard: Size, screen: Size): Viewport {
  const keep = 80
  return {
    ...viewport,
    x: clamp(viewport.x, keep - artboard.width * viewport.scale, screen.width - keep),
    y: clamp(viewport.y, keep - artboard.height * viewport.scale, screen.height - keep),
  }
}
