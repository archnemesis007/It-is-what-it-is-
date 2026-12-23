import { useLayoutEffect, useMemo } from 'react'
import { isAdjusted } from '@/core/adjustments'
import type { Adjustments } from '@/core/types'
import { bake } from './bake'
import { releaseCanvas, type Photo } from './photo'

const inUse = new WeakSet<HTMLCanvasElement>()

/** The photo with its adjustments applied. Works again only when the photo or a setting changes. */
export function useAdjusted(
  image: Photo['image'] | undefined,
  adjustments: Adjustments,
): Photo['image'] | undefined {
  const baked = useMemo(
    () => (image && isAdjusted(adjustments) ? bake(image, adjustments) : null),
    [image, adjustments],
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
