import { boundingBox, intersects, slideHeight, type Rect } from './geometry'
import { SLIDE_WIDTH, type Doc, type Element } from './types'

export interface Slice extends Rect {
  /** 1-based number in the file name: the order to post in. */
  order: number
}

/**
 * Cuts the artboard into export tiles, returned in posting order.
 *
 * Carousels go left to right. Grids go in reverse (bottom-right first), because a profile shows the
 * newest post first, so the top-left tile has to be posted last.
 */
export function slicesOf(doc: Doc): Slice[] {
  const height = slideHeight(doc)
  const rects: Rect[] = []
  for (let row = 0; row < doc.rows; row++) {
    for (let column = 0; column < doc.slides.length; column++) {
      rects.push({ x: column * SLIDE_WIDTH, y: row * height, width: SLIDE_WIDTH, height })
    }
  }
  if (doc.mode === 'grid') rects.reverse()
  return rects.map((rect, index) => ({ ...rect, order: index + 1 }))
}

/** Visible elements that paint at least one pixel inside the rect, allowing for shadows. */
export function elementsIn(doc: Doc, rect: Rect): Element[] {
  return doc.elements.filter((element) => {
    if (element.hidden) return false
    const box = boundingBox(element)
    const { shadow } = element
    const spread = shadow ? shadow.blur * 2 + Math.max(Math.abs(shadow.x), Math.abs(shadow.y)) : 0
    return intersects(rect, {
      x: box.x - spread,
      y: box.y - spread,
      width: box.width + spread * 2,
      height: box.height + spread * 2,
    })
  })
}
