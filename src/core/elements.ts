import { DEFAULT_CROP } from './crop'
import { createPhoto, newId } from './factory'
import { canHaveChin } from './frames'
import { slideIndexAt } from './geometry'
import { regroupCopies } from './groups'
import { isLine } from './shapes'
import type {
  Doc,
  Element,
  OverlayElement,
  PhotoElement,
  ShapeElement,
  StickerElement,
} from './types'

export type ElementPatch = Partial<Omit<Element, 'id' | 'type'>> & Record<string, unknown>
export type LayerMove = 'forward' | 'backward' | 'front' | 'back'

/** Turns an element a quarter turn clockwise about its centre. */
export function quarterTurn({ rotation }: Element): number {
  const turned = (rotation + 90) % 360
  return turned > 180 ? turned - 360 : turned
}

/**
 * Mirrors something the way it looks on screen: across swaps left and right. Once it is on its
 * side, its own left and right have become top and bottom.
 */
export function flip(element: PhotoElement | StickerElement | OverlayElement, across: boolean) {
  const onItsSide = Math.abs(Math.round(element.rotation / 90)) % 2 === 1
  return {
    ...(across === onItsSide ? { flipY: !element.flipY } : { flipX: !element.flipX }),
    // In a mirror, a photo that leaned to the left leans to the right.
    ...(element.type === 'photo' &&
      element.crop.angle !== 0 && { crop: { ...element.crop, angle: -element.crop.angle } }),
  }
}

/** Applies a patch to one element. Callers pass only fields that exist on that element's type. */
export function patchElement(doc: Doc, id: string, patch: ElementPatch): Doc {
  return {
    ...doc,
    elements: doc.elements.map((element) =>
      element.id === id ? ({ ...element, ...patch } as Element) : element,
    ),
  }
}

/** An empty photo frame in place of a shape. Null for lines, which have no inside. */
export function toFrame(element: ShapeElement): PhotoElement | null {
  const { shape, fill, border, ...rest } = element
  if (isLine(shape)) return null
  const frame = createPhoto({
    ...rest,
    type: 'photo',
    mask: shape,
    border,
    placeholder: fill ?? '#c9cdcf',
  })
  return canHaveChin(frame) ? frame : { ...frame, border: { ...frame.border, chin: 0 } }
}

export const removeElements = (doc: Doc, ids: readonly string[]): Doc => ({
  ...doc,
  elements: doc.elements.filter((element) => !ids.includes(element.id)),
})

/** Copies elements to just above the topmost of them, a little to the side. */
export function duplicateElements(doc: Doc, ids: readonly string[]): { doc: Doc; ids: string[] } {
  const copies = regroupCopies(
    doc.elements
      .filter((element) => ids.includes(element.id))
      .map((element) => ({
        ...element,
        id: newId(),
        x: element.x + 16,
        y: element.y + 16,
        locked: false,
      })),
  )
  const top = doc.elements.findLastIndex((element) => ids.includes(element.id))
  return {
    doc: { ...doc, elements: doc.elements.toSpliced(top + 1, 0, ...copies) },
    ids: copies.map(({ id }) => id),
  }
}

/** Moves elements in the paint order, keeping the order they have among themselves. */
export function moveLayers(doc: Doc, ids: readonly string[], move: LayerMove): Doc {
  const moving = doc.elements.filter((element) => ids.includes(element.id))
  const rest = doc.elements.filter((element) => !ids.includes(element.id))
  if (moving.length === 0) return doc
  // How many of the others are behind the first of them now.
  const below = doc.elements.indexOf(moving[0]!)
  const at = {
    forward: Math.min(below + 1, rest.length),
    backward: Math.max(below - 1, 0),
    front: rest.length,
    back: 0,
  }[move]
  const elements = rest.toSpliced(at, 0, ...moving)
  const same = elements.every((element, index) => element === doc.elements[index])
  return same ? doc : { ...doc, elements }
}

/** Puts an element at an exact place in the paint order: 0 is the back. */
export function moveLayerTo(doc: Doc, id: string, to: number): Doc {
  const from = doc.elements.findIndex((element) => element.id === id)
  const element = doc.elements[from]
  if (!element || to === from || to < 0 || to >= doc.elements.length) return doc
  return { ...doc, elements: doc.elements.toSpliced(from, 1).toSpliced(to, 0, element) }
}

/** Visible empty frames in reading order: slide by slide, then top to bottom, then left to right. */
export function emptyFrames(doc: Doc): PhotoElement[] {
  const slide = (element: Element) => slideIndexAt(element.x, doc.slides.length)
  return doc.elements
    .filter(
      (element): element is PhotoElement =>
        element.type === 'photo' && !element.assetId && !element.hidden,
    )
    .sort((a, b) => slide(a) - slide(b) || a.y - b.y || a.x - b.x)
}

/** Puts photos into empty frames in order. Returns whatever did not fit. */
export function autoFill(doc: Doc, assetIds: string[]): { doc: Doc; leftover: string[] } {
  const frames = emptyFrames(doc)
  const assignment = new Map<string, string>()
  frames.slice(0, assetIds.length).forEach((frame, i) => assignment.set(frame.id, assetIds[i]!))
  return {
    doc: {
      ...doc,
      elements: doc.elements.map((element) => {
        const assetId = assignment.get(element.id)
        return assetId && element.type === 'photo'
          ? { ...element, assetId, crop: DEFAULT_CROP }
          : element
      }),
    },
    leftover: assetIds.slice(frames.length),
  }
}

/** Every photo in use, backgrounds included. Photos that no draft lists here get deleted. */
export const assetIdsIn = (doc: Doc): string[] => [
  ...new Set([
    ...doc.elements.flatMap((element) =>
      element.type === 'photo' && element.assetId ? [element.assetId] : [],
    ),
    ...[doc, ...doc.slides].flatMap(({ background }) =>
      background?.type === 'photo' ? [background.assetId] : [],
    ),
  ]),
]
