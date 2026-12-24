import Konva from 'konva'
import type { Point, Rect } from '@/core/geometry'
import type { Doc, TextElement } from '@/core/types'
import { stickerFonts } from '@/core/stickers'
import { loadFonts } from '@/data/fonts'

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
    text: element.text,
    width: element.width - padding.x * 2,
    fontFamily: element.fontFamily,
    fontSize: element.fontSize,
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

/** The blocks of colour behind the text, relative to the element's centre. */
export function backgroundBlocks(element: TextElement): (Rect & { radius: number })[] {
  const { background, letterSpacing, fontSize, lineHeight } = element
  if (!background) return []
  const padding = paddingOf(element)
  const node = new Konva.Text(textAttributes(element))
  const line = fontSize * lineHeight
  const lines = node.textArr.flatMap(({ text, width }, i) => {
    if (!text.trim()) return []
    const free = node.width() - width
    const x = node.x() + { left: 0, center: free / 2, right: free }[element.align]
    // Konva counts a space after the last letter too, which would look lopsided.
    const letters = Math.max(width - Math.max(letterSpacing, 0), 0)
    return {
      x: x - padding.x,
      y: node.y() + i * line - padding.y,
      width: letters + padding.x * 2,
      height: line + padding.y * 2,
    }
  })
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

const texts = (doc: Doc) => doc.elements.filter((element) => element.type === 'text')

export const loadDocFonts = (doc: Doc): Promise<void> =>
  loadFonts(
    doc.elements.flatMap((element) =>
      element.type === 'text'
        ? element.fontFamily
        : element.type === 'sticker'
          ? stickerFonts(element)
          : [],
    ),
    texts(doc)
      .map((element) => element.text)
      .join('') || undefined,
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
