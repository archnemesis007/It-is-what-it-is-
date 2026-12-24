import type Konva from 'konva'
import { Group, Shape } from 'react-konva'
import { isLine } from '@/core/shapes'
import type { Border, LineName, Mask, ShapeElement } from '@/core/types'
import { traceInset, traceMask } from './masks'

interface BorderedProps {
  width: number
  height: number
  cornerRadius: number
  border: Border
  mask: Mask
}

/** Drawn at twice its width and clipped to the frame, so it follows any shape from the inside. */
export function BorderLines({ width, height, cornerRadius, border, mask: frame }: BorderedProps) {
  // Around the film, not around each of its holes.
  const mask = frame === 'film' ? 'rect' : frame
  const double = border.style === 'double'
  const line = double ? border.width / 3 : border.width
  const paint = { stroke: border.color, listening: false }
  return (
    <>
      <Group
        clipFunc={(context) => traceMask(context, mask, width, height, cornerRadius)}
        listening={false}
      >
        <Shape
          {...paint}
          strokeWidth={line * 2}
          dash={border.style === 'dashed' ? [line * 2.4, line * 1.6] : undefined}
          sceneFunc={(context, shape) => {
            traceMask(context, mask, width, height, cornerRadius)
            context.strokeShape(shape)
          }}
        />
      </Group>
      {double && (
        <Shape
          {...paint}
          strokeWidth={line}
          sceneFunc={(context, shape) => {
            // A smaller stamp or tear would not line up with the outer one.
            const inner = ['stamp', 'torn'].includes(mask) ? 'rect' : mask
            traceInset(context, inner, width, height, cornerRadius, line * 2.5)
            context.strokeShape(shape)
          }}
        />
      )}
    </>
  )
}

/** Draws a line along the middle of a box, centred on 0, 0. */
export function paintLine(
  context: CanvasRenderingContext2D,
  name: LineName,
  width: number,
  height: number,
  color: string,
) {
  const [w, h] = [width, Math.max(height, 0.5)]
  context.strokeStyle = color
  context.fillStyle = color
  context.lineCap = 'round'
  context.lineJoin = 'round'
  context.beginPath()
  switch (name) {
    case 'line':
      context.rect(-w / 2, -h / 2, w, h)
      return context.fill()
    case 'line-dashed': {
      context.lineCap = 'butt'
      context.lineWidth = h
      const dash = Math.max(h * 3, 6)
      const gap = dash * 0.7
      // Whole dashes at both ends.
      const count = Math.max(Math.round((w + gap) / (dash + gap)), 1)
      const scale = w / (count * dash + (count - 1) * gap)
      context.setLineDash([dash * scale, gap * scale])
      context.moveTo(-w / 2, 0)
      context.lineTo(w / 2, 0)
      return context.stroke()
    }
    case 'line-dotted': {
      const count = Math.max(Math.round((w - h) / (h * 2.2)), 1)
      for (let i = 0; i <= count; i++) {
        const x = -w / 2 + h / 2 + ((w - h) / count) * i
        context.moveTo(x + h / 2, 0)
        context.arc(x, 0, h / 2, 0, Math.PI * 2)
      }
      return context.fill()
    }
    case 'line-wave': {
      const line = h * 0.22
      const [swing, length] = [(h - line) / 2, w - line]
      const waves = Math.max(Math.round(length / (h * 2)), 1)
      const steps = waves * 24
      for (let i = 0; i <= steps; i++) {
        const x = -length / 2 + (length * i) / steps
        context.lineTo(x, -Math.sin((i / 24) * Math.PI * 2) * swing)
      }
      context.lineWidth = line
      return context.stroke()
    }
    case 'line-arrow': {
      const line = Math.max(h * 0.14, 1)
      const [tip, reach] = [w / 2 - line / 2, (h - line) / 2]
      context.moveTo(-w / 2 + line / 2, 0)
      context.lineTo(tip, 0)
      context.moveTo(tip - reach * 1.1, -reach)
      context.lineTo(tip, 0)
      context.lineTo(tip - reach * 1.1, reach)
      context.lineWidth = line
      return context.stroke()
    }
  }
}

/** Thin things need more room than they show to be hit with a finger. */
const REACH = 22

export function ShapeBody({
  element,
  paint,
}: {
  element: ShapeElement
  /** Its shadow, if that can be drawn along with it. */
  paint: Konva.ShapeConfig | undefined
}) {
  const { shape, fill, width, height, cornerRadius, border } = element
  if (isLine(shape)) {
    return (
      <Shape
        sceneFunc={({ _context: context }) =>
          paintLine(context, shape, width, height, fill ?? border.color)
        }
        hitFunc={({ _context: context }, { colorKey }) => {
          const tall = Math.max(height, REACH)
          context.fillStyle = colorKey
          context.fillRect(-width / 2, -tall / 2, width, tall)
        }}
      />
    )
  }
  const trace = (context: Konva.Context) => traceMask(context, shape, width, height, cornerRadius)
  return (
    <>
      <Shape
        {...paint}
        fill={fill ?? undefined}
        sceneFunc={(context, node) => {
          trace(context)
          context.fillShape(node)
        }}
        hitFunc={(context, { colorKey }) => {
          const pen = context._context
          trace(context)
          if (fill !== null) {
            pen.fillStyle = colorKey
            return pen.fill()
          }
          // Taps in the middle of an empty shape reach what is inside it.
          pen.strokeStyle = colorKey
          pen.lineWidth = Math.max(border.width * 2, REACH)
          pen.stroke()
        }}
      />
      {border.width > 0 && (
        <BorderLines {...{ width, height, cornerRadius, border }} mask={shape} />
      )}
    </>
  )
}
