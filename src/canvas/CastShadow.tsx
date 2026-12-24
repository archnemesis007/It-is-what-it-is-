import type Konva from 'konva'
import { SceneCanvas } from 'konva/lib/Canvas'
import { Shape } from 'react-konva'
import { shadowOffset, shadowReach } from '@/core/shadow'
import type { Element, Shadow } from '@/core/types'
import { overhang } from './text'

interface Area {
  x: number
  y: number
  width: number
  height: number
}

/** Kept between draws, because making canvases while something is dragged is slow. */
const scratch: SceneCanvas[] = []

function blank(index: number, width: number, height: number): SceneCanvas {
  const canvas = (scratch[index] ??= new SceneCanvas({ width: 0, height: 0, pixelRatio: 1 }))
  if (canvas.width < width || canvas.height < height) {
    canvas.setSize(Math.max(canvas.width, width), Math.max(canvas.height, height))
  }
  const context = canvas._canvas.getContext('2d')!
  context.setTransform(1, 0, 0, 1, 0, 0)
  context.clearRect(0, 0, width, height)
  return canvas
}

/** The upright box around the element, in the pixels of the canvas. */
function boxOf({ width, height }: Element, matrix: DOMMatrix): Area {
  const across = Math.abs(matrix.a * width) + Math.abs(matrix.c * height)
  const down = Math.abs(matrix.b * width) + Math.abs(matrix.d * height)
  return { x: matrix.e - across / 2, y: matrix.f - down / 2, width: across, height: down }
}

/** The part of `box`, grown by `by`, that lies on the canvas grown by `edge`. In whole pixels. */
function visible(box: Area, by: number, canvas: HTMLCanvasElement, edge: number): Area {
  const x = Math.floor(Math.max(box.x - by, -edge))
  const y = Math.floor(Math.max(box.y - by, -edge))
  return {
    x,
    y,
    width: Math.ceil(Math.min(box.x + box.width + by, canvas.width + edge)) - x,
    height: Math.ceil(Math.min(box.y + box.height + by, canvas.height + edge)) - y,
  }
}

function drawShadow(
  { _context: context }: Konva.Context,
  shape: Konva.Shape,
  element: Element,
  shadow: Shadow,
) {
  const body = shape.getParent()?.findOne<Konva.Group>('.body')
  if (!body) return
  const canvas = context.canvas
  const matrix = context.getTransform()
  const scale = Math.hypot(matrix.a, matrix.b)
  const reach = Math.ceil(shadowReach(shadow) * scale)
  const box = boxOf(element, matrix)
  // Includes parts just off this slide, whose shadow may still fall on it.
  const over = Math.ceil(overhang(element) * scale)
  const from = visible(box, over + 2, canvas, reach)
  const to = visible(box, over + reach, canvas, 0)
  if (from.width <= 0 || from.height <= 0 || to.width <= 0 || to.height <= 0) return

  // The element as it really looks, holes and all.
  const shapeOf = blank(0, from.width, from.height)
  const inner = shapeOf._canvas.getContext('2d')!
  const placed = new DOMMatrix(shape.getAbsoluteTransform().getMatrix())
  const base = matrix.multiply(placed.inverse())
  inner.setTransform(base.a, base.b, base.c, base.d, base.e - from.x, base.f - from.y)
  // Solid here. The element's opacity is applied once, at the end.
  const innerContext = shapeOf.getContext()
  innerContext._opacityRoot = body
  try {
    body.drawScene(shapeOf)
  } finally {
    innerContext._opacityRoot = undefined
  }

  const cast = blank(1, to.width, to.height)._canvas.getContext('2d')!
  const stamp = () => {
    const { width, height } = from
    const [x, y] = [from.x - to.x, from.y - to.y]
    cast.drawImage(shapeOf._canvas, 0, 0, width, height, x, y, width, height)
  }
  const offset = shadowOffset(shadow)
  cast.save()
  cast.shadowColor = shadow.color
  cast.shadowBlur = shadow.blur * scale
  cast.shadowOffsetX = offset.x * scale
  cast.shadowOffsetY = offset.y * scale
  stamp()
  cast.restore()
  // Leaves only what falls outside, so a see-through photo does not show its own shadow.
  cast.save()
  cast.globalCompositeOperation = 'destination-out'
  stamp()
  cast.restore()

  context.save()
  context.setTransform(1, 0, 0, 1, 0, 0)
  context.globalAlpha = element.opacity * shadow.opacity
  const { x, y, width, height } = to
  context.drawImage(cast.canvas, 0, 0, width, height, x, y, width, height)
  context.restore()
}

/**
 * The shadow of something see-through or blended. Canvas shadows show through what casts them and blend
 * along with it, so this draws the shadow by itself, only where the element is not. Put it before a
 * group named `body`.
 */
export function CastShadow({ element, shadow }: { element: Element; shadow: Shadow }) {
  return (
    <Shape
      listening={false}
      sceneFunc={(context, shape) => drawShadow(context, shape, element, shadow)}
    />
  )
}
