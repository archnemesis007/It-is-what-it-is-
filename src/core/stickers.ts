import { STICKERS, type Part, type Sticker, type StickerCategory, type Words } from './stickerArt'
import { isLine } from './shapes'
import type { Element, StickerElement } from './types'

export const STICKER_CATEGORIES: StickerCategory[] = [
  'Tape',
  'Paper',
  'Film',
  'Arrows',
  'Dates',
  'Numbers',
  'Doodles',
  'Camera',
]

const byId = new Map(STICKERS.map((sticker) => [sticker.id, sticker]))

/** Undefined for a sticker added in a newer version of the app. */
export const findSticker = (id: string): Sticker | undefined => byId.get(id)

/** Whether the handles may change its proportions. */
export const stretchesFreely = (element: Element): boolean =>
  element.type === 'shape' ||
  element.type === 'overlay' ||
  (element.type === 'sticker' && !!findSticker(element.sticker)?.stretch)

/** Tape and other thin strips get pulled longer, so they have their own handles and a Thickness slider. */
export const isThin = (element: Element): boolean =>
  element.type === 'shape'
    ? isLine(element.shape)
    : element.type === 'sticker' && !!findSticker(element.sticker)?.thin

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')

/** "2026-12-05", which is also what a date field gives. In the time zone of the device. */
export const today = (now = new Date()): string =>
  [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-')

function wordsFor(date: string, number: number): Words {
  const [year = '', monthNumber = '', day = ''] = date.split('-')
  return {
    number: String(number),
    year,
    monthNumber,
    day,
    month: MONTHS[Number(monthNumber) - 1] ?? '',
  }
}

export interface StickerDrawing {
  parts: Part[]
  /** From the units of the drawing to those of the element. */
  scaleX: number
  scaleY: number
}

export type Drawn = Pick<StickerElement, 'sticker' | 'width' | 'height' | 'date' | 'number'>

/** The drawing at the element's size, from its top left corner. */
export function drawSticker({
  sticker,
  width,
  height,
  date,
  number,
}: Drawn): StickerDrawing | null {
  const found = findSticker(sticker)
  if (!found) return null
  const words = wordsFor(date ?? today(), number ?? 1)
  const [byWidth, byHeight] = [width / found.width, height / found.height]
  if (!found.stretch) {
    const parts = found.draw(found.width, found.height, words)
    return { parts, scaleX: byWidth, scaleY: byHeight }
  }
  const scale = found.stretch === 'height' ? byHeight : Math.min(byWidth, byHeight)
  // Below this the ends of a strip would run into each other, so it is squeezed instead.
  const w = Math.max(width / scale, found.width * 0.4)
  const h = height / scale
  return { parts: found.draw(w, h, words), scaleX: width / w, scaleY: scale }
}

/** Stickers in this category whose name or keywords contain the start of every word typed. */
export function searchStickers(query: string, category: StickerCategory | null): Sticker[] {
  const typed = query.toLowerCase().split(/\s+/).filter(Boolean)
  return STICKERS.filter((sticker) => {
    if (category && sticker.category !== category) return false
    const words = `${sticker.name} ${sticker.category} ${sticker.words}`
      .toLowerCase()
      .split(/[\s-]+/)
    return typed.every((start) => words.some((word) => word.startsWith(start)))
  })
}

/** Fonts used inside this sticker, which must be loaded before it is drawn. */
export const stickerFonts = (element: Drawn): string[] =>
  drawSticker(element)?.parts.flatMap((part) => ('font' in part ? part.font : [])) ?? []
