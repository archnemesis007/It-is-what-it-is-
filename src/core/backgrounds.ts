import { DEFAULT_CROP } from './crop'
import { artboardSize, slideHeight, type Rect } from './geometry'
import { slicesOf } from './slicing'
import { SLIDE_WIDTH, type Background, type Crop, type Doc, type PhotoBackground } from './types'

export interface Backdrop {
  key: string
  box: Rect
  background: Background
}

/** The document's background, then the slides that have their own, in the order to draw them. */
export function backdropsOf(doc: Doc): Backdrop[] {
  const own = doc.slides.flatMap(({ id, background }, index): Backdrop[] => {
    if (!background) return []
    const box = { x: index * SLIDE_WIDTH, y: 0, width: SLIDE_WIDTH, height: slideHeight(doc) }
    return [{ key: id, box, background }]
  })
  const whole = { x: 0, y: 0, ...artboardSize(doc) }
  return [{ key: 'artboard', box: whole, background: doc.background }, ...own]
}

/** Where a background photo is drawn: once across its whole box, or once on every slide in it. */
export const photoBoxes = (doc: Doc, box: Rect, { repeat }: PhotoBackground): Rect[] =>
  repeat && box.width > SLIDE_WIDTH
    ? slicesOf(doc).map(({ x, y, width, height }) => ({ x, y, width, height }))
    : [box]

/** A photo that fills its box has room to move one way only, so one number is enough. */
export const backgroundCrop = ({ position }: PhotoBackground): Crop => ({
  ...DEFAULT_CROP,
  focusX: position / 100,
  focusY: position / 100,
})

export const createPhotoBackground = (assetId: string): PhotoBackground => ({
  ...{ type: 'photo', assetId, blur: 40, dim: 15, position: 50, repeat: false },
})
