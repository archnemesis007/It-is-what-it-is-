import { SLIDE_HEIGHT, SLIDE_WIDTH, type Doc } from './types'

export interface Point {
  x: number
  y: number
}

/** Axis-aligned rectangle, top-left origin. */
export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), Math.max(min, max))

export const slideHeight = (doc: Doc): number => SLIDE_HEIGHT[doc.ratio]

export const artboardSize = (doc: Doc): { width: number; height: number } => ({
  width: doc.slides.length * SLIDE_WIDTH,
  height: doc.rows * slideHeight(doc),
})

/** The slide (column) under a global x, clamped to the artboard. */
export const slideIndexAt = (x: number, slideCount: number): number =>
  clamp(Math.floor(x / SLIDE_WIDTH), 0, slideCount - 1)

/** Bounding box of a centre-anchored, possibly rotated box. */
export function boundingBox(box: {
  x: number
  y: number
  width: number
  height: number
  rotation: number
}): Rect {
  const angle = (box.rotation * Math.PI) / 180
  const cos = Math.abs(Math.cos(angle))
  const sin = Math.abs(Math.sin(angle))
  const width = box.width * cos + box.height * sin
  const height = box.width * sin + box.height * cos
  return { x: box.x - width / 2, y: box.y - height / 2, width, height }
}

export const intersects = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
