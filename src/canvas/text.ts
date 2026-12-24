import Konva from 'konva'
import type { Point, Rect } from '@/core/geometry'
import { displayText } from '@/core/lettering'
import { stickerFonts } from '@/core/stickers'
import type { Doc, Element, TextElement } from '@/core/types'
import { fontStyle, loadFonts, type FontFace } from '@/data/fonts'

/** Room a background needs beside the text, compared with above and below it. */
const SIDE_PADDING = { box: 1.4, pill: 2, lines: 1 }

/** Space between the element's edge and its text, in logical px. */
function paddingOf({ background, fontSize, width }: TextElement): Point {
  if (!background) return { x: 0, y: 0 }
  const y = background.padding * fontSize
  // Narrow boxes keep at least half their width for letters.
  return { x: Math.min(y * SIDE_PADDING[background.style], width / 4), y }
}

/** Shared by measuring and drawing, so the two can never disagree. Places the text by its centre. */
export const textAttributes = (element: TextElement) => {
  const padding = paddingOf(element)
  return {
    x: padding.x - element.width / 2,
    y: padding.y - element.height / 2,
    text: displayText(element),
    width: element.width - padding.x * 2,
    fontFamily: element.fontFamily,
    fontSize: element.fontSize,
    fontStyle: fontStyle(element),
    fill: element.color,
    align: element.align,
    letterSpacing: element.letterSpacing,
    lineHeight: element.lineHeight,
  }
}

/** Returns the element with its height set to what its wrapped text needs. */
export function fitTextHeight(element: TextElement): TextElement {
  const node = new Konva.Text(textAttributes(element))
  const height = node.height() + paddingOf(element).y * 2
  node.destroy()
  return { ...element, height }
}

interface Line extends Rect {
  text: string
}

/** Where the letters of each line are, relative to the element's centre. Leaves out empty lines. */
function linesOf(node: Konva.Text, { align, letterSpacing }: TextElement): Line[] {
  const height = node.fontSize() * node.lineHeight()
  return node.textArr.flatMap(({ text, width, lastInParagraph }, i) => {
    if (!text.trim()) return []
    const free = node.width() - width
    const stretched = align === 'justify' && !lastInParagraph && text.includes(' ')
    const x = { left: 0, center: free / 2, right: free, justify: 0 }[align]
    // Konva counts a space after the last letter too, which would look lopsided.
    const letters = (stretched ? node.width() : width) - Math.max(letterSpacing, 0)
    return { text, x: node.x() + x, y: node.y() + i * height, width: Math.max(letters, 0), height }
  })
}

/** The blocks of colour behind the text, relative to the element's centre. */
export function backgroundBlocks(element: TextElement): (Rect & { radius: number })[] {
  const { background, fontSize, lineHeight } = element
  if (!background) return []
  const padding = paddingOf(element)
  const node = new Konva.Text(textAttributes(element))
  const line = fontSize * lineHeight
  const lines = linesOf(node, element).map(({ x, y, width, height }) => ({
    x: x - padding.x,
    y: y - padding.y,
    width: width + padding.x * 2,
    height: height + padding.y * 2,
  }))
  node.destroy()
  if (lines.length === 0) return []
  const corner = fontSize * 0.12
  if (background.style === 'lines') return lines.map((block) => ({ ...block, radius: corner }))
  const x = Math.min(...lines.map((block) => block.x))
  const right = Math.max(...lines.map((block) => block.x + block.width))
  // Round ends sized for one line, or the corners of a tall pill would cut into its text.
  const radius = background.style === 'pill' ? (line + padding.y * 2) / 2 : corner
  return [{ x, y: -element.height / 2, width: right - x, height: element.height, radius }]
}

/** Drawn here because Konva's own lines cannot be outlined, and overshoot some justified text. */
export function strokesOf(element: TextElement): { under: Rect[]; through: Rect[] } {
  const { underline, strike, bold, fontSize } = element
  if (!underline && !strike) return { under: [], through: [] }
  const node = new Konva.Text(textAttributes(element))
  const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = node.measureSize('M')
  const height = fontSize * (bold ? 0.09 : 0.06)
  const at = (above: (text: string) => number) =>
    linesOf(node, element).map(({ text, x, y, width, height: line }) => ({
      x,
      y: y + (line + ascent - descent) / 2 - above(text) - height / 2,
      width,
      height,
    }))
  const rows = {
    under: underline ? at(() => -fontSize * 0.15) : [],
    // Through the middle of small letters, or of capitals if there is nothing else.
    through: strike
      ? at((text) => {
          const tallest = text === text.toUpperCase() ? 'H' : 'x'
          return node.measureSize(tallest).actualBoundingBoxAscent / 2
        })
      : [],
  }
  node.destroy()
  return rows
}

export const outlineWidth = ({ outline, fontSize }: TextElement): number =>
  outline ? outline.width * fontSize : 0

/** How far letters can reach out of the element's box: slanted ends, flourishes and outlines. */
export const overhang = (element: Element): number =>
  element.type === 'text' ? element.fontSize * 0.6 + outlineWidth(element) : 0

const faceOf = ({ fontFamily, bold, italic }: TextElement) => ({ family: fontFamily, bold, italic })

/** Await this before measuring or drawing text in a font it has not used yet. */
export const loadTextFont = (element: TextElement): Promise<void> =>
  loadFonts([faceOf(element)], displayText(element) || undefined)

const texts = (doc: Doc) => doc.elements.filter((element) => element.type === 'text')

export const loadDocFonts = (doc: Doc): Promise<void> =>
  loadFonts(
    doc.elements.flatMap((element): (FontFace | string)[] => {
      if (element.type === 'text') return [faceOf(element)]
      return element.type === 'sticker' ? stickerFonts(element) : []
    }),
    texts(doc).map(displayText).join('') || undefined,
  )

/** Re-measures every text element. Needed for templates, whose heights are estimates. */
export async function fitDocText(doc: Doc): Promise<Doc> {
  await loadDocFonts(doc)
  return {
    ...doc,
    elements: doc.elements.map((element) =>
      element.type === 'text' ? fitTextHeight(element) : element,
    ),
  }
}
