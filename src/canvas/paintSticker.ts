import { drawSticker, type StickerDrawing } from '@/core/stickers'
import type { Paint } from '@/core/stickerArt'
import type { StickerElement } from '@/core/types'

const SHADES = { dark: '#15181a', light: '#ffffff' }

/** Draws with its top left corner at the origin. The library's pictures use this too. */
export function paintSticker(
  context: CanvasRenderingContext2D,
  { parts, scaleX, scaleY }: StickerDrawing,
  colors: string[],
) {
  const colorOf = (paint: Paint) =>
    paint === 'main' ? colors[0]! : paint === 'second' ? (colors[1] ?? colors[0]!) : SHADES[paint]
  const { globalAlpha } = context
  context.save()
  context.scale(scaleX, scaleY)
  context.lineCap = 'round'
  context.lineJoin = 'round'
  for (const part of parts) {
    context.globalAlpha = globalAlpha * (part.opacity ?? 1)
    if ('text' in part) {
      context.font = `${part.bold ? 700 : 400} ${part.size}px "${part.font}"`
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.fillStyle = colorOf(part.fill)
      context.fillText(part.text, part.x, part.y)
      continue
    }
    const path = new Path2D(part.path)
    if (part.fill) {
      context.fillStyle = colorOf(part.fill)
      context.fill(path)
    }
    if (part.stroke) {
      context.strokeStyle = colorOf(part.stroke)
      context.lineWidth = part.line ?? 1
      context.stroke(path)
    }
  }
  context.restore()
}

/** How far from a line of a hollow sticker a tap still counts, in its own units. */
const REACH = 26

/** Marks where a hollow sticker can be tapped: along its lines, but not in the space between them. */
export function traceTaps(
  context: CanvasRenderingContext2D,
  element: Pick<StickerElement, 'sticker' | 'width' | 'height' | 'date'>,
  color: string,
) {
  const drawing = drawSticker(element)
  if (!drawing) return
  context.save()
  context.scale(drawing.scaleX, drawing.scaleY)
  context.strokeStyle = color
  context.lineWidth = REACH
  for (const part of drawing.parts) if ('path' in part) context.stroke(new Path2D(part.path))
  context.restore()
}
