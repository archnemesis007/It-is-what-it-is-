import { Rect } from 'react-konva'
import { artboardSize, type Rect as Box } from '@/core/geometry'
import { SLIDE_WIDTH, type Background, type Doc } from '@/core/types'

function fillOf(background: Background, { width, height }: { width: number; height: number }) {
  if (background.type === 'solid') return { fill: background.color }
  const angle = (background.angle * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  // Long enough that the first and last stops land exactly on the corners.
  const reach = (Math.abs(width * cos) + Math.abs(height * sin)) / 2
  const last = Math.max(background.stops.length - 1, 1)
  return {
    fillLinearGradientStartPoint: { x: width / 2 - cos * reach, y: height / 2 - sin * reach },
    fillLinearGradientEndPoint: { x: width / 2 + cos * reach, y: height / 2 + sin * reach },
    fillLinearGradientColorStops: background.stops.flatMap((color, i) => [i / last, color]),
  }
}

/**
 * The document background, then any per-slide overrides. Draw it in the same Konva Layer as the
 * elements: each Layer is its own canvas, and blend modes cannot reach through to another one.
 */
export function BackgroundView({ doc }: { doc: Doc }) {
  const size = artboardSize(doc)
  const parts: { key: string; box: Box; background: Background }[] = [
    { key: 'artboard', box: { x: 0, y: 0, ...size }, background: doc.background },
    ...doc.slides.flatMap((slide, index) =>
      slide.background
        ? [
            {
              key: slide.id,
              box: { x: index * SLIDE_WIDTH, y: 0, width: SLIDE_WIDTH, height: size.height },
              background: slide.background,
            },
          ]
        : [],
    ),
  ]
  // Remount when the fill type changes, so no solid or gradient attributes linger on the node.
  return parts.map(({ key, box, background }) => (
    <Rect
      key={`${key}-${background.type}`}
      {...box}
      {...fillOf(background, box)}
      listening={false}
    />
  ))
}
