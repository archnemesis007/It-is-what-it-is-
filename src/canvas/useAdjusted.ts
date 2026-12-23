import { useLayoutEffect, useMemo } from 'react'
import { isAdjusted } from '@/core/adjustments'
import type { Rect } from '@/core/geometry'
import type { Adjustments } from '@/core/types'
import { bake, type BakeSettings } from './bake'
import { releaseCanvas, type Photo } from './photo'

const inUse = new WeakSet<HTMLCanvasElement>()
const WHOLE: Rect = { x: 0, y: 0, width: 1, height: 1 }

/**
 * The photo with its adjustments applied. Works again only when the photo or a setting changes, or, if
 * there is a vignette, when a different part of the photo (`frame`, as fractions of it) shows.
 */
export function useAdjusted(
  image: Photo['image'] | undefined,
  adjustments: Adjustments,
  frame: Rect = WHOLE,
): Photo['image'] | undefined {
  // As text, so that equal settings count as the same whichever object they came in.
  const settings = isAdjusted(adjustments)
    ? JSON.stringify({ adjustments, frame: adjustments.vignette ? frame : WHOLE })
    : null
  const baked = useMemo(
    () => (image && settings ? bake(image, JSON.parse(settings) as BakeSettings) : null),
    [image, settings],
  )
  useLayoutEffect(() => {
    if (!baked) return
    inUse.add(baked)
    return () => {
      inUse.delete(baked)
      // Not at once: React's strict mode runs this and then goes on using the same canvas.
      queueMicrotask(() => {
        if (!inUse.has(baked)) releaseCanvas(baked)
      })
    }
  }, [baked])
  return baked ?? image
}
