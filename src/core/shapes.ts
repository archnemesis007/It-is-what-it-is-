import type { LineName, Mask, ShapeElement, ShapeName } from './types'

/** What people see them called, in the order to show them. */
export const SHAPES: { name: Exclude<Mask, 'film' | 'phone'>; label: string }[] = [
  { name: 'rect', label: 'Rectangle' },
  { name: 'ellipse', label: 'Oval' },
  { name: 'arch', label: 'Arch' },
  { name: 'heart', label: 'Heart' },
  { name: 'star', label: 'Star' },
  { name: 'blob', label: 'Blob' },
  { name: 'flower', label: 'Flower' },
  { name: 'cloud', label: 'Cloud' },
  { name: 'triangle', label: 'Triangle' },
  { name: 'diamond', label: 'Diamond' },
  { name: 'hexagon', label: 'Hexagon' },
  { name: 'half', label: 'Half circle' },
  { name: 'slant', label: 'Slanted' },
  { name: 'plus', label: 'Plus' },
  { name: 'burst', label: 'Burst' },
  { name: 'bubble', label: 'Speech bubble' },
  { name: 'torn', label: 'Torn paper' },
  { name: 'stamp', label: 'Stamp' },
]

export const LINES: { name: LineName; label: string }[] = [
  { name: 'line', label: 'Line' },
  { name: 'line-dashed', label: 'Dashed line' },
  { name: 'line-dotted', label: 'Dotted line' },
  { name: 'line-wave', label: 'Wavy line' },
  { name: 'line-arrow', label: 'Arrow' },
]

export const isLine = (shape: ShapeName): shape is LineName => shape.startsWith('line')

/** How tall each line starts out. An arrow's head and a wave's swing are part of that. */
const LINE_HEIGHT: Record<LineName, number> = {
  line: 3,
  'line-dashed': 3,
  'line-dotted': 5,
  'line-wave': 14,
  'line-arrow': 22,
}

/** Width over height, for shapes that only look right when they are not square. */
const RATIO: Partial<Record<ShapeName, number>> = { half: 2, cloud: 1.5, bubble: 1.25 }
const ratioOf = (shape: ShapeName) => RATIO[shape] ?? 1

/** What to change to make this a different shape. A line and a solid shape cannot share a size. */
export function withShape(element: ShapeElement, shape: ShapeName): Partial<ShapeElement> {
  if (isLine(shape)) {
    return {
      shape,
      width: isLine(element.shape) ? element.width : Math.max(element.width, 120),
      height: LINE_HEIGHT[shape],
      // Nothing would be left of a line without its colour.
      fill: element.fill ?? element.border.color,
    }
  }
  const height = (width: number) => width / ratioOf(shape)
  if (!isLine(element.shape)) {
    // Once someone has stretched a shape, its size is theirs.
    const untouched = Math.abs(element.width / element.height - ratioOf(element.shape)) < 0.01
    return untouched ? { shape, height: height(element.width) } : { shape }
  }
  const width = Math.min(element.width, 140)
  return { shape, width, height: height(width) }
}
