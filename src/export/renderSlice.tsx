import type Konva from 'konva'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { Layer, Stage } from 'react-konva'
import { BackgroundView } from '@/canvas/BackgroundView'
import { ElementView, type EmptyFrames } from '@/canvas/ElementView'
import type { PhotoMap } from '@/canvas/photo'
import type { Rect } from '@/core/geometry'
import { elementsIn } from '@/core/slicing'
import type { Doc, Element } from '@/core/types'

/**
 * Draws one region of the artboard into its own canvas, on a stage nobody sees.
 *
 * Never rasterise the whole panorama at export size and cut it up: 20 slides is 21600 x 1350, and
 * iOS before 18 silently returns a blank canvas above 16.7 million pixels. A separate stage also
 * means the export cannot be affected by the editor's zoom, pan, guides or selection.
 *
 * Fonts must already be loaded; see loadDocFonts.
 */
export function renderSlice(
  doc: Doc,
  rect: Rect,
  scale: number,
  photos: PhotoMap,
  emptyFrames: EmptyFrames = 'hidden',
): HTMLCanvasElement {
  // Above 1x, let pixelRatio do the scaling, so the stage's own canvases stay small.
  const stageScale = Math.min(scale, 1)
  const root = createRoot(document.createElement('div'))
  let stage: Konva.Stage | null = null
  try {
    flushSync(() =>
      root.render(
        <Stage
          ref={(node) => {
            stage = node ?? stage
          }}
          width={Math.round(rect.width * stageScale)}
          height={Math.round(rect.height * stageScale)}
          scaleX={stageScale}
          scaleY={stageScale}
          listening={false}
        >
          <Layer x={-rect.x} y={-rect.y}>
            <BackgroundView doc={doc} photos={photos} />
            {elementsIn(doc, rect).map((element) => (
              <ElementView
                key={element.id}
                element={element}
                photo={
                  element.type === 'photo' && element.assetId
                    ? photos.get(element.assetId)
                    : undefined
                }
                emptyFrames={emptyFrames}
              />
            ))}
          </Layer>
        </Stage>,
      ),
    )
    return stage!.toCanvas({ pixelRatio: scale / stageScale })
  } finally {
    root.unmount()
  }
}

/** Draws one element upright on a transparent canvas, at most `maxEdge` px on its longest side. */
export function renderElement(
  element: Element,
  photos: PhotoMap,
  maxEdge: number,
): HTMLCanvasElement {
  const { width, height } = element
  const doc: Doc = {
    mode: 'carousel',
    ratio: '1:1',
    slides: [{ id: 'element' }],
    rows: 1,
    background: { type: 'solid', color: 'transparent' },
    elements: [
      {
        ...element,
        x: width / 2,
        y: height / 2,
        rotation: 0,
        opacity: 1,
        blend: 'normal',
        shadow: undefined,
        hidden: false,
      },
    ],
  }
  const rect = { x: 0, y: 0, width, height }
  return renderSlice(doc, rect, maxEdge / Math.max(width, height), photos, 'tone')
}
