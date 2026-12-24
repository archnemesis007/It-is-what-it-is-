import { stretchesFreely } from './stickers'
import { createSlide, newId } from './factory'
import { artboardSize, slideHeight, slideIndexAt } from './geometry'
import { boundsOf, regroupCopies } from './groups'
import { MAX_SLIDES, SLIDE_HEIGHT, SLIDE_WIDTH, type Doc, type Element, type Ratio } from './types'

/**
 * Slide operations on a continuous canvas.
 *
 * The rule: an element travels with the slide that contains its centre. That keeps seam-spanning
 * elements whole, and matches what people expect to move when they drag a slide thumbnail.
 *
 * A group travels as one, by the centre of the box around it.
 *
 * The exception: strips and photos that run behind two or more whole slides belong to all of them, so
 * they grow and shrink instead.
 */

/** Finds the slide each element belongs to. */
function ownersIn(doc: Doc): (element: Element) => number {
  const at = (x: number) => slideIndexAt(x, doc.slides.length)
  const groups = new Map<string, number>()
  for (const { group } of doc.elements) {
    if (!group || groups.has(group)) continue
    const members = doc.elements.filter((element) => element.group === group)
    // A panorama in the group stretches in place, so the others keep to their own slides.
    if (members.some(spanOf)) continue
    const box = boundsOf(members)
    groups.set(group, at(box.x + box.width / 2))
  }
  return ({ group, x }) => (group ? groups.get(group) : undefined) ?? at(x)
}

/** Ends of an element along its own horizontal axis, or null if it is not a panorama. */
function spanOf(element: Element): { left: number; right: number } | null {
  // Text wraps to its width, so stretching it would reflow the words.
  if (element.type === 'text') return null
  // An arrow would be pulled out of shape. Tape only gets longer.
  if (element.type === 'sticker' && !stretchesFreely(element)) return null
  const cos = Math.abs(Math.cos((element.rotation * Math.PI) / 180))
  // Turned further than about 30 degrees, it crosses the slides rather than running along them.
  if (cos < 0.86) return null
  const half = (element.width * cos) / 2
  // Half a pixel of tolerance, for ends that were placed by snapping or resizing.
  const left = element.x - half
  const right = element.x + half
  const first = Math.ceil((left - 0.5) / SLIDE_WIDTH)
  const last = Math.floor((right + 0.5) / SLIDE_WIDTH)
  return last - first >= 2 ? { left, right } : null
}

/**
 * Moves a panorama's ends. `added` is how far everything to the right of the change moved, and
 * `after` is the share of the element (0 to 1) on that side.
 */
function stretch<T extends Element>(
  element: T,
  left: number,
  right: number,
  added: number,
  after: number,
): T {
  const angle = (element.rotation * Math.PI) / 180
  const slope = Math.tan(angle)
  const x = (left + right) / 2
  return {
    ...element,
    width: (right - left) / Math.abs(Math.cos(angle)),
    x,
    // A tilted strip cannot stay in line with what is on both sides of the change, so share the
    // difference in proportion. At either end of the strip there is none.
    y: element.y + slope * (x - element.x) - added * slope * after,
  }
}

/** Moves elements out of the way of a new slide at `index`, stretching panoramas across it. */
function makeRoom(doc: Doc, index: number, continuePhotos: boolean): Element[] {
  const ownerOf = ownersIn(doc)
  const at = index * SLIDE_WIDTH
  const atEnd = index === doc.slides.length
  return doc.elements.map((element) => {
    const span = spanOf(element)
    if (span) {
      const inside = span.left < at - 0.5 && span.right > at + 0.5
      // A strip that runs to the last edge carries on. A photo there is a finished picture, and
      // stretching would crop it differently, so a slide added after it is left empty.
      const carriesOn = element.type !== 'photo' || continuePhotos
      if (atEnd ? carriesOn && span.right > at - 0.5 : inside) {
        const after = Math.max(0, span.right - at) / (span.right - span.left)
        return stretch(element, span.left, span.right + SLIDE_WIDTH, SLIDE_WIDTH, after)
      }
    }
    return !atEnd && ownerOf(element) >= index
      ? { ...element, x: element.x + SLIDE_WIDTH }
      : element
  })
}

/** Inserts a blank slide so that it becomes slide `index`. */
export function insertSlide(doc: Doc, index: number): Doc {
  if (doc.slides.length >= MAX_SLIDES) return doc
  return {
    ...doc,
    slides: doc.slides.toSpliced(index, 0, createSlide()),
    elements: makeRoom(doc, index, false),
  }
}

/** Removes a slide and its elements. The last remaining slide cannot be removed. */
export function deleteSlide(doc: Doc, index: number): Doc {
  if (doc.slides.length <= 1) return doc
  const ownerOf = ownersIn(doc)
  const start = index * SLIDE_WIDTH
  const end = start + SLIDE_WIDTH
  /** Where a point ends up once the slide is cut out and the gap closed. */
  const close = (x: number) => (x <= start ? x : x >= end ? x - SLIDE_WIDTH : start)
  return {
    ...doc,
    slides: doc.slides.toSpliced(index, 1),
    elements: doc.elements.flatMap((element) => {
      const span = spanOf(element)
      if (span && span.left < end && span.right > start) {
        const left = close(span.left)
        const right = close(span.right)
        const after = Math.max(0, right - start) / (right - left)
        return [stretch(element, left, right, -SLIDE_WIDTH, Math.min(after, 1))]
      }
      const owner = ownerOf(element)
      if (owner === index) return []
      return [owner > index ? { ...element, x: element.x - SLIDE_WIDTH } : element]
    }),
  }
}

/** Copies a slide and its elements, placing the copy directly after it. */
export function duplicateSlide(doc: Doc, index: number): Doc {
  const source = doc.slides[index]
  if (!source || doc.slides.length >= MAX_SLIDES) return doc
  const ownerOf = ownersIn(doc)
  const start = index * SLIDE_WIDTH
  const copies = doc.elements
    .filter((element) => {
      const span = spanOf(element)
      // A panorama behind this slide already continues behind the copy.
      if (span && span.left < start + SLIDE_WIDTH && span.right > start) return false
      return ownerOf(element) === index
    })
    .map((element) => ({ ...element, id: newId(), x: element.x + SLIDE_WIDTH }))
  return {
    ...doc,
    slides: doc.slides.toSpliced(index + 1, 0, { ...source, id: newId() }),
    elements: [...makeRoom(doc, index + 1, true), ...regroupCopies(copies)],
  }
}

/** Moves a slide, with its elements, from one position to another. */
export function moveSlide(doc: Doc, from: number, to: number): Doc {
  const moving = doc.slides[from]
  if (!moving || !doc.slides[to] || from === to) return doc
  const slides = doc.slides.toSpliced(from, 1).toSpliced(to, 0, moving)
  const ownerOf = ownersIn(doc)
  const newIndex = new Map(slides.map((slide, index) => [slide.id, index]))
  const start = Math.min(from, to) * SLIDE_WIDTH
  const end = (Math.max(from, to) + 1) * SLIDE_WIDTH
  return {
    ...doc,
    slides,
    elements: doc.elements.map((element) => {
      const span = spanOf(element)
      // The shuffle happens entirely in front of it, so it has no reason to move.
      if (span && span.left <= start + 0.5 && span.right >= end - 0.5) return element
      const owner = ownerOf(element)
      const target = newIndex.get(doc.slides[owner]!.id)!
      return target === owner
        ? element
        : { ...element, x: element.x + (target - owner) * SLIDE_WIDTH }
    }),
  }
}

/** Changes the slide shape. Width is fixed, so elements only shift to stay vertically centred. */
export function changeRatio(doc: Doc, ratio: Ratio): Doc {
  const board = artboardSize(doc).height
  const shift = ((SLIDE_HEIGHT[ratio] - slideHeight(doc)) * doc.rows) / 2
  return {
    ...doc,
    ratio,
    elements: doc.elements.map((element) => {
      const moved = { ...element, y: element.y + shift }
      // One that covered the slides from top to bottom still has to.
      return element.type === 'overlay' && element.height >= board - 1
        ? { ...moved, height: element.height + shift * 2 }
        : moved
    }),
  }
}
