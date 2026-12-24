import '@fontsource/anton/400.css'
import '@fontsource/caveat/400.css'
import '@fontsource/caveat/700.css'
import '@fontsource/courier-prime/400.css'
import '@fontsource/courier-prime/400-italic.css'
import '@fontsource/courier-prime/700.css'
import '@fontsource/courier-prime/700-italic.css'
import '@fontsource/instrument-serif/400.css'
import '@fontsource/instrument-serif/400-italic.css'
import '@fontsource-variable/schibsted-grotesk/wght.css'
import '@fontsource-variable/schibsted-grotesk/wght-italic.css'

export interface FontOption {
  /** CSS family name, stored in documents. Never rename one that has shipped. */
  family: string
  label: string
}

/**
 * All bundled and OFL-licensed, so exports work offline and may be used commercially.
 * Where a font has no bold or italic of its own, the browser thickens or slants the normal one.
 */
export const FONTS: FontOption[] = [
  { family: 'Instrument Serif', label: 'Serif' },
  { family: 'Schibsted Grotesk Variable', label: 'Sans' },
  { family: 'Anton', label: 'Poster' },
  { family: 'Courier Prime', label: 'Typewriter' },
  { family: 'Caveat', label: 'Script' },
]

export interface FontFace {
  family: string
  bold?: boolean
  italic?: boolean
}

/** As CSS and Konva write it. */
export const fontStyle = ({ bold, italic }: Omit<FontFace, 'family'>): string =>
  [italic && 'italic', bold && 'bold'].filter(Boolean).join(' ') || 'normal'

/**
 * Canvas text silently falls back to a system font if its font is not loaded yet, and does not
 * repaint later. Await this before measuring or drawing any text.
 */
export async function loadFonts(faces: Iterable<FontFace | string>, sample = 'Aa'): Promise<void> {
  const fonts = Array.from(faces, (face) =>
    typeof face === 'string' ? `32px "${face}"` : `${fontStyle(face)} 32px "${face.family}"`,
  )
  await Promise.all([...new Set(fonts)].map((font) => document.fonts.load(font, sample)))
}
