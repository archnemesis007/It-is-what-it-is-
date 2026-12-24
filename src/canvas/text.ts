import Konva from 'konva'
import { bend, letters, stack, type MeasuredLine, type Placed } from '@/core/flow'
import type { Point, Rect } from '@/core/geometry'
import { displayText } from '@/core/lettering'
import { stickerFonts } from '@/core/stickers'
import type { Doc, Element, TextElement } from '@/core/types'
import { fontStyle, loadFonts, type FontFace } from '@/data/fonts'
import { readyFont } from '@/storage/fonts'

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

let ruler: CanvasRenderingContext2D | undefined

/** Where each letter of curved or stacked text goes, before any padding. Null for straight text. */
export function placeLetters(element: TextElement): Placed | null {
  const { flow, curve, fontSize, letterSpacing, lineHeight, align } = element
  if (flow === 'straight') return null
  ruler ??= document.createElement('canvas').getContext('2d')!
  ruler.font = fontOf(element)
  const width = (text: string) => ruler!.measureText(text).width
  const lines = displayText(element)
    .split('\n')
    .map((line): MeasuredLine => {
      let before = ''
      const glyphs = letters(line).map((text, i) => {
        // Measured from the start of the line, which keeps the font's spacing between pairs of letters.
        const glyph = { text, x: width(before) + i * letterSpacing, width: width(text) }
        before += text
        return glyph
      })
      return { glyphs, width: width(line) + glyphs.length * letterSpacing }
    })
  const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = ruler.measureText('M')
  const metrics = {
    line: fontSize * lineHeight,
    baseline: (ascent - descent) / 2,
    letterSpacing,
    align,
  }
  return flow === 'curved' ? bend(lines, curve, metrics) : stack(lines, fontSize, metrics)
}

export const fontOf = (element: TextElement) =>
  `${fontStyle(element)} ${element.fontSize}px "${element.fontFamily}"`

/** Returns the element with the size its letters need: its height, or both sides if it is not straight. */
export function fitText(element: TextElement): TextElement {
  const placed = placeLetters(element)
  if (placed) {
    const y = (element.background?.padding ?? 0) * element.fontSize
    const x = element.background ? y * SIDE_PADDING[element.background.style] : 0
    return { ...element, width: placed.width + x * 2, height: placed.height + y * 2 }
  }
  const node = new Konva.Text(textAttributes(element))
  const height = node.height() + paddingOf(element).y * 2
  node.destroy()
  return { ...element, height }
}

/** The width straight text needs to stay on the lines it was typed on. */
export function naturalWidth(element: TextElement): number {
  const node = new Konva.Text({ ...textAttributes(element), width: undefined })
  const width = node.width()
  node.destroy()
  return width + paddingOf(element).x * 2 + 1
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
  const corner = fontSize * 0.12
  if (element.flow !== 'straight' && background.style === 'box') {
    const { width, height } = element
    return [{ x: -width / 2, y: -height / 2, width, height, radius: corner }]
  }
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
  if (background.style === 'lines') return lines.map((block) => ({ ...block, radius: corner }))
  const x = Math.min(...lines.map((block) => block.x))
  const right = Math.max(...lines.map((block) => block.x + block.width))
  // Round ends sized for one line, or the corners of a tall pill would cut into its text.
  const radius = background.style === 'pill' ? (line + padding.y * 2) / 2 : corner
  return [{ x, y: -element.height / 2, width: right - x, height: element.height, radius }]
}

/** The box around the letters of straight text, which a gradient runs across. */
export function inkBox(element: TextElement): Rect {
  const node = new Konva.Text(textAttributes(element))
  const lines = linesOf(node, element)
  node.destroy()
  if (lines.length === 0) return { x: 0, y: 0, width: 0, height: 0 }
  const x = Math.min(...lines.map((line) => line.x))
  const y = lines[0]!.y
  const last = lines.at(-1)!
  const right = Math.max(...lines.map((line) => line.x + line.width))
  return { x, y, width: right - x, height: last.y + last.height - y }
}

/** How thick the lines under and through text are, and how far above its foot. */
export const LINES = { weight: 0.06, boldWeight: 0.09, under: -0.15 }

/** Drawn here because Konva's own lines cannot be outlined, and overshoot some justified text. */
export function strokesOf(element: TextElement): { under: Rect[]; through: Rect[] } {
  const { underline, strike, bold, fontSize } = element
  if (!underline && !strike) return { under: [], through: [] }
  const node = new Konva.Text(textAttributes(element))
  const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = node.measureSize('M')
  const height = fontSize * (bold ? LINES.boldWeight : LINES.weight)
  const at = (above: (text: string) => number) =>
    linesOf(node, element).map(({ text, x, y, width, height: line }) => ({
      x,
      y: y + (line + ascent - descent) / 2 - above(text) - height / 2,
      width,
      height,
    }))
  const rows = {
    under: underline ? at(() => fontSize * LINES.under) : [],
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
export async function loadTextFont(element: TextElement): Promise<void> {
  await readyFont(element.fontFamily)
  await loadFonts([faceOf(element)], displayText(element) || undefined)
}

const texts = (doc: Doc) => doc.elements.filter((element) => element.type === 'text')

export async function loadDocFonts(doc: Doc): Promise<void> {
  await Promise.all(texts(doc).map(({ fontFamily }) => readyFont(fontFamily)))
  await loadFonts(
    doc.elements.flatMap((element): (FontFace | string)[] => {
      if (element.type === 'text') return [faceOf(element)]
      return element.type === 'sticker' ? stickerFonts(element) : []
    }),
    texts(doc).map(displayText).join('') || undefined,
  )
}

/** Re-measures every text element. Needed for templates, whose heights are estimates. */
export async function fitDocText(doc: Doc): Promise<Doc> {
  await loadDocFonts(doc)
  return {
    ...doc,
    elements: doc.elements.map((element) => (element.type === 'text' ? fitText(element) : element)),
  }
}
