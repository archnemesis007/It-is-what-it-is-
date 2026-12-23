import { newId } from './factory'
import { boundingBox, intersects, type Rect } from './geometry'
import type { Doc, Element } from './types'

/**
 * Working with several elements at once. A group is only a shared id on its members: it has no
 * position or order of its own, so grouping never changes how anything looks.
 */

const chosen = (doc: Doc, ids: readonly string[]) =>
  doc.elements.filter((element) => ids.includes(element.id))

/** Adds the rest of every group that any of these belong to. */
export function withGroups(doc: Doc, ids: readonly string[]): string[] {
  const groups = new Set(chosen(doc, ids).flatMap(({ group }) => group ?? []))
  return doc.elements
    .filter(({ id, group }) => ids.includes(id) || (group && groups.has(group)))
    .map(({ id }) => id)
}

/** True when these are all the members of one group, and nothing else. */
export function isOneGroup(doc: Doc, ids: readonly string[]): boolean {
  const elements = chosen(doc, ids)
  const group = elements[0]?.group
  return (
    !!group &&
    elements.length > 1 &&
    elements.every((element) => element.group === group) &&
    doc.elements.every((element) => element.group !== group || ids.includes(element.id))
  )
}

const setGroup = (doc: Doc, ids: readonly string[], group: string | null): Doc => ({
  ...doc,
  elements: doc.elements.map((element) =>
    ids.includes(element.id) ? { ...element, group } : element,
  ),
})

/** Joins these into one group, leaving any groups they were in. */
export const groupElements = (doc: Doc, ids: readonly string[]): Doc =>
  ids.length < 2 ? doc : setGroup(doc, ids, newId())

export const ungroupElements = (doc: Doc, ids: readonly string[]): Doc => setGroup(doc, ids, null)

/**
 * Gives copied elements groups of their own, so that they do not join the group they came from. A
 * lone copy taken out of a group stands by itself.
 */
export function regroupCopies<T extends Element>(copies: T[]): T[] {
  const groups = new Map<string, string>()
  return copies.map((copy) => {
    const { group } = copy
    if (!group) return copy
    if (copies.filter((other) => other.group === group).length < 2) return { ...copy, group: null }
    if (!groups.has(group)) groups.set(group, newId())
    return { ...copy, group: groups.get(group)! }
  })
}

/** Smallest upright box around all of these. */
export function boundsOf(elements: readonly Element[]): Rect {
  const boxes = elements.map(boundingBox)
  const x = Math.min(...boxes.map((box) => box.x))
  const y = Math.min(...boxes.map((box) => box.y))
  return {
    x,
    y,
    width: Math.max(...boxes.map((box) => box.x + box.width)) - x,
    height: Math.max(...boxes.map((box) => box.y + box.height)) - y,
  }
}

/** Visible, unlocked elements that a selection box touches, together with the rest of their groups. */
export function elementsTouching(doc: Doc, box: Rect): string[] {
  const touched = doc.elements.filter((element) => {
    if (element.locked || element.hidden) return false
    const bounds = boundingBox(element)
    // A box drawn entirely on top of a backdrop is meant for the things in front of it.
    const isBackdrop =
      bounds.x < box.x &&
      bounds.y < box.y &&
      bounds.x + bounds.width > box.x + box.width &&
      bounds.y + bounds.height > box.y + box.height
    return !isBackdrop && intersects(bounds, box)
  })
  return withGroups(
    doc,
    touched.map(({ id }) => id),
  )
}

/**
 * The things to line up: each whole group counts as one, so it keeps its arrangement. When a single
 * group is all there is, its members are lined up with each other instead.
 */
export function unitsOf(doc: Doc, ids: readonly string[]): Element[][] {
  const movable = chosen(doc, ids).filter((element) => !element.locked)
  const units = new Map<string, Element[]>()
  for (const element of movable) {
    const key = element.group ?? element.id
    units.set(key, [...(units.get(key) ?? []), element])
  }
  return units.size === 1 ? movable.map((element) => [element]) : [...units.values()]
}

/** Moves each element by its own amount. */
function shift(doc: Doc, moves: ReadonlyMap<string, { x: number; y: number }>): Doc {
  return {
    ...doc,
    elements: doc.elements.map((element) => {
      const by = moves.get(element.id)
      return by ? { ...element, x: element.x + by.x, y: element.y + by.y } : element
    }),
  }
}

/** Moves every unlocked element by the same amount. */
export const moveElements = (doc: Doc, ids: readonly string[], x: number, y: number): Doc =>
  shift(
    doc,
    new Map(
      chosen(doc, ids)
        .filter((element) => !element.locked)
        .map(({ id }) => [id, { x, y }]),
    ),
  )

export type Alignment = 'left' | 'centre' | 'right' | 'top' | 'middle' | 'bottom'

/** Lines elements up with the outer edge, or the middle, of the box around them all. */
export function alignElements(doc: Doc, ids: readonly string[], alignment: Alignment): Doc {
  const units = unitsOf(doc, ids)
  if (units.length < 2) return doc
  const all = boundsOf(units.flat())
  const moves = new Map<string, { x: number; y: number }>()
  for (const unit of units) {
    const box = boundsOf(unit)
    const right = all.x + all.width - box.width
    const bottom = all.y + all.height - box.height
    const by = {
      left: { x: all.x - box.x, y: 0 },
      centre: { x: (all.x + right) / 2 - box.x, y: 0 },
      right: { x: right - box.x, y: 0 },
      top: { x: 0, y: all.y - box.y },
      middle: { x: 0, y: (all.y + bottom) / 2 - box.y },
      bottom: { x: 0, y: bottom - box.y },
    }[alignment]
    for (const { id } of unit) moves.set(id, by)
  }
  return shift(doc, moves)
}

/** Makes the gaps equal. The two outermost stay where they are. */
export function spaceEvenly(doc: Doc, ids: readonly string[], axis: 'x' | 'y'): Doc {
  const size = axis === 'x' ? 'width' : 'height'
  const units = unitsOf(doc, ids)
    .map((unit) => ({ unit, box: boundsOf(unit) }))
    .sort((a, b) => a.box[axis] + a.box[size] / 2 - (b.box[axis] + b.box[size] / 2))
  if (units.length < 3) return doc
  const first = units[0]!.box
  const last = units.at(-1)!.box
  const inner = units.slice(1, -1)
  const space = last[axis] - (first[axis] + first[size])
  // Negative when they overlap, which spreads the overlap evenly instead.
  const gap = (space - inner.reduce((sum, { box }) => sum + box[size], 0)) / (units.length - 1)
  const moves = new Map<string, { x: number; y: number }>()
  let at = first[axis] + first[size] + gap
  for (const { unit, box } of inner) {
    const by = at - box[axis]
    for (const { id } of unit) moves.set(id, axis === 'x' ? { x: by, y: 0 } : { x: 0, y: by })
    at += box[size] + gap
  }
  return shift(doc, moves)
}
