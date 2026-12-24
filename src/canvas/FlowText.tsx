import type Konva from 'konva'
import { Shape } from 'react-konva'
import { gradientLine, type Arc, type Placed } from '@/core/flow'
import type { TextElement } from '@/core/types'
import { fontOf, LINES, outlineWidth, placeLetters } from './text'

type Context = Konva.Context['_context']

/** A line that follows an arc, `above` the foot of its letters. */
function traceArc(context: Context, arc: Arc, above: number, extra = 0) {
  const radius = Math.max(arc.radius + arc.outward * above, 0.1)
  const more = extra / radius
  // Without this, a line would join each arc to the next.
  context.moveTo(
    arc.x + radius * Math.cos(arc.from - more),
    arc.y + radius * Math.sin(arc.from - more),
  )
  context.arc(arc.x, arc.y, radius, arc.from - more, arc.to + more)
}

/** The colour behind curved text that follows its lines, or behind each stacked column. */
export function FlowBackdrop({ element }: { element: TextElement }) {
  const { background, fontSize, lineHeight, flow } = element
  const placed = placeLetters(element)
  if (!background || !placed) return null
  const padding = background.padding * fontSize
  const round = background.style === 'pill'
  return (
    <Shape
      opacity={background.opacity}
      listening={false}
      sceneFunc={({ _context: context }) => {
        context.beginPath()
        if (flow === 'curved') {
          for (const arc of placed.arcs) {
            traceArc(context, arc, middleOf(element), round ? 0 : padding * 1.4)
          }
          context.strokeStyle = background.color
          context.lineWidth = fontSize * lineHeight + padding * 2
          context.lineCap = round ? 'round' : 'butt'
          context.stroke()
          return
        }
        for (const column of placed.columns) {
          const [width, height] = [column.width + padding * 2, column.height + padding * 2]
          const radius = round ? Math.min(width, height) / 2 : fontSize * 0.12
          context.roundRect(column.x - padding, column.y - padding, width, height, radius)
        }
        context.fillStyle = background.color
        context.fill()
      }}
    />
  )
}

/** How far the middle of a line is above the foot of its letters. */
const middleOf = ({ fontSize }: TextElement) => fontSize * 0.3

function paint(context: Context, element: TextElement, placed: Placed) {
  const { color, outline, gradient, underline, strike, bold, fontSize } = element
  const { glyphs, arcs, width, height } = placed
  const reach = outlineWidth(element)
  const weight = fontSize * (bold ? LINES.boldWeight : LINES.weight)
  const ends =
    gradient && gradientLine({ x: -width / 2, y: -height / 2, width, height }, gradient.angle)

  /** The gradient as seen from a point turned by `angle`, so that it runs across the letters unbroken. */
  const fillAt = (x: number, y: number, angle: number) => {
    if (!gradient || !ends) return color
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    const [from, to] = [ends.start, ends.end].map((point) => ({
      x: (point.x - x) * cos + (point.y - y) * sin,
      y: (point.y - y) * cos - (point.x - x) * sin,
    })) as [typeof ends.start, typeof ends.start]
    const fill = context.createLinearGradient(from.x, from.y, to.x, to.y)
    fill.addColorStop(0, color)
    fill.addColorStop(1, gradient.color)
    return fill
  }
  const lines = (above: number, extra: number, fill: string | CanvasGradient) => {
    context.beginPath()
    for (const arc of arcs) traceArc(context, arc, above, extra)
    context.strokeStyle = fill
    context.lineWidth = weight + extra * 2
    context.stroke()
  }
  const letters = (draw: (text: string, x: number, fill: string | CanvasGradient) => void) => {
    for (const { text, x, y, angle, width: wide } of glyphs) {
      context.save()
      context.translate(x, y)
      context.rotate(angle)
      draw(text, -wide / 2, fillAt(x, y, angle))
      context.restore()
    }
  }
  const under = fontSize * LINES.under
  context.font = fontOf(element)
  context.textBaseline = 'alphabetic'
  context.textAlign = 'left'
  const through = strike ? context.measureText('x').actualBoundingBoxAscent / 2 : 0
  if (outline && reach > 0) {
    if (underline) lines(under, reach, outline.color)
    if (strike) lines(through, reach, outline.color)
    context.lineJoin = 'round'
    context.miterLimit = 2
    letters((text, x) => {
      context.strokeStyle = outline.color
      context.lineWidth = reach * 2
      context.strokeText(text, x, 0)
    })
  }
  if (underline) lines(under, 0, fillAt(0, 0, 0))
  letters((text, x, fill) => {
    context.fillStyle = fill
    context.fillText(text, x, 0)
  })
  if (strike) lines(through, 0, fillAt(0, 0, 0))
}

/** Text that is curved or stacked. Konva only draws straight text, so the letters are placed one by one. */
export function FlowText({ element }: { element: TextElement }) {
  const placed = placeLetters(element)
  if (!placed) return null
  return (
    <Shape
      listening={false}
      sceneFunc={({ _context: context }) => paint(context, element, placed)}
    />
  )
}
