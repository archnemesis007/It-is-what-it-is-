import { artboardSize, type Rect } from './geometry'
import { SLIDE_WIDTH, type Doc } from './types'

/** Profiles show every post at this shape, whatever shape it was posted in. */
const PROFILE_RATIO = 3 / 4
/**
 * What Instagram draws over a story, as shares of its height: the name and progress bar above, the
 * reply field below. Meta only publishes figures for ads, whose bottom margin is larger (35%).
 */
const STORY_TOP = 0.14
const STORY_BOTTOM = 0.2

/** Parts of the artboard that Instagram will crop or cover. Nothing important should sit there. */
export function coveredAreas(doc: Doc): Rect[] {
  // Grid tiles already have the shape a profile shows.
  if (doc.mode === 'grid') return []
  const { width, height } = artboardSize(doc)
  if (doc.ratio === '9:16') {
    const bottom = height * STORY_BOTTOM
    return [
      { x: 0, y: 0, width, height: height * STORY_TOP },
      { x: 0, y: height - bottom, width, height: bottom },
    ]
  }
  // The profile shows the first slide, trimmed at both sides.
  const trimmed = (SLIDE_WIDTH - height * PROFILE_RATIO) / 2
  if (trimmed <= 0) return []
  return [0, SLIDE_WIDTH - trimmed].map((x) => ({ x, y: 0, width: trimmed, height }))
}
