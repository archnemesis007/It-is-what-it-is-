import type Konva from 'konva'
import { Line, Rect, Shape, Text } from 'react-konva'
import { artboardSize, slideHeight } from '@/core/geometry'
import { coveredAreas } from '@/core/safeZones'
import type { Guide, Span } from '@/core/snapping'
import { SLIDE_WIDTH, type Doc } from '@/core/types'

const ACCENT = '#0b6e5c'
const SNAP = '#e0356b'

/** Dashed on a white base, so the line stays visible over any photo. Constant width on screen. */
function CutLine({ points }: { points: number[] }) {
  const shared = { points, listening: false, strokeScaleEnabled: false, strokeWidth: 1.5 }
  return (
    <>
      <Line {...shared} stroke="#ffffff" opacity={0.85} />
      <Line {...shared} stroke={ACCENT} dash={[5, 5]} />
    </>
  )
}

/** Where the artboard will be cut, and the slide numbers, which stay when the lines are off. Lives in the overlay layer, so it can never be exported. */
export function CutLines({ doc, scale, lines }: { doc: Doc; scale: number; lines: boolean }) {
  const { width, height } = artboardSize(doc)
  const rowHeight = slideHeight(doc)
  return (
    <>
      {(lines ? doc.slides.slice(1) : []).map((slide, i) => {
        const x = (i + 1) * SLIDE_WIDTH
        return <CutLine key={slide.id} points={[x, 0, x, height]} />
      })}
      {Array.from({ length: lines ? doc.rows - 1 : 0 }, (_, i) => {
        const y = (i + 1) * rowHeight
        return <CutLine key={i} points={[0, y, width, y]} />
      })}
      {doc.mode === 'carousel' &&
        doc.slides.map((slide, i) => (
          <Text
            key={slide.id}
            text={String(i + 1)}
            x={i * SLIDE_WIDTH}
            y={-20 / scale}
            width={SLIDE_WIDTH * scale}
            align="center"
            scaleX={1 / scale}
            scaleY={1 / scale}
            fontSize={12}
            fontFamily="Schibsted Grotesk Variable"
            fill="#4d565b"
            listening={false}
          />
        ))}
    </>
  )
}

/** Shades what Instagram will crop or cover. In the overlay layer too, so it is never exported. */
export function SafeZones({ doc }: { doc: Doc }) {
  return coveredAreas(doc).map((area) => (
    <Rect
      key={`${area.x} ${area.y}`}
      {...area}
      fill="rgba(21, 24, 26, 0.45)"
      stroke="#ffffff"
      strokeWidth={1}
      strokeScaleEnabled={false}
      listening={false}
    />
  ))
}

/** Lines something has snapped to, and the gaps or sizes that now match. */
export function SnapGuides({ doc, guides, spans }: { doc: Doc; guides: Guide[]; spans: Span[] }) {
  const { width, height } = artboardSize(doc)
  return (
    <>
      {guides.map(({ axis, at }) => (
        <Line
          key={axis}
          points={axis === 'x' ? [at, 0, at, height] : [0, at, width, at]}
          stroke={SNAP}
          strokeWidth={1}
          strokeScaleEnabled={false}
          listening={false}
        />
      ))}
      {spans.map((span) => (
        <Measure key={`${span.axis} ${span.from} ${span.at}`} {...span} />
      ))}
    </>
  )
}

/** A distance, with a tick at each end. White underneath keeps it visible over photos. */
function Measure({ axis, from, to, at }: Span) {
  const draw = (context: Konva.Context, shape: Konva.Shape) => {
    const tick = 5 / shape.getAbsoluteScale().x
    const line = (a: number, b: number, c: number, d: number) => {
      context.moveTo(...(axis === 'x' ? ([a, b] as const) : ([b, a] as const)))
      context.lineTo(...(axis === 'x' ? ([c, d] as const) : ([d, c] as const)))
    }
    context.beginPath()
    line(from, at, to, at)
    line(from, at - tick, from, at + tick)
    line(to, at - tick, to, at + tick)
    context.strokeShape(shape)
  }
  const shared = { sceneFunc: draw, strokeScaleEnabled: false, listening: false }
  return (
    <>
      <Shape {...shared} stroke="#ffffff" strokeWidth={4} />
      <Shape {...shared} stroke={SNAP} strokeWidth={2} />
    </>
  )
}
