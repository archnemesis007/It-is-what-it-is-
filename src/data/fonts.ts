import '@fontsource-variable/bodoni-moda/wght-italic.css'
import '@fontsource-variable/bodoni-moda/wght.css'
import '@fontsource-variable/cormorant-garamond/wght-italic.css'
import '@fontsource-variable/cormorant-garamond/wght.css'
import '@fontsource-variable/dancing-script/wght.css'
import '@fontsource-variable/montserrat/wght-italic.css'
import '@fontsource-variable/montserrat/wght.css'
import '@fontsource-variable/playfair-display/wght-italic.css'
import '@fontsource-variable/playfair-display/wght.css'
import '@fontsource-variable/schibsted-grotesk/wght-italic.css'
import '@fontsource-variable/schibsted-grotesk/wght.css'
import '@fontsource-variable/space-grotesk/wght.css'
import '@fontsource-variable/unbounded/wght.css'
import '@fontsource/abril-fatface/400.css'
import '@fontsource/anton/400.css'
// Latin only: the rest is a hundred files of Korean.
import '@fontsource/bagel-fat-one/latin-400.css'
import '@fontsource/bebas-neue/400.css'
import '@fontsource/caveat/400.css'
import '@fontsource/caveat/700.css'
import '@fontsource/courier-prime/400-italic.css'
import '@fontsource/courier-prime/400.css'
import '@fontsource/courier-prime/700-italic.css'
import '@fontsource/courier-prime/700.css'
import '@fontsource/dm-serif-display/400-italic.css'
import '@fontsource/dm-serif-display/400.css'
import '@fontsource/homemade-apple/400.css'
import '@fontsource/instrument-serif/400-italic.css'
import '@fontsource/instrument-serif/400.css'
import '@fontsource/league-gothic/400.css'
import '@fontsource/permanent-marker/400.css'
import '@fontsource/pinyon-script/400.css'
import '@fontsource/reenie-beanie/400.css'
import '@fontsource/shrikhand/400.css'
import '@fontsource/space-mono/400-italic.css'
import '@fontsource/space-mono/400.css'
import '@fontsource/space-mono/700-italic.css'
import '@fontsource/space-mono/700.css'
import '@fontsource/special-elite/400.css'
import '@fontsource/vt323/400.css'

export const FONT_GROUPS = ['Serif', 'Sans', 'Poster', 'Handwriting', 'Typewriter'] as const

export interface FontOption {
  /** CSS family name, stored in documents. Never rename one that has shipped. */
  family: string
  name: string
  group: (typeof FONT_GROUPS)[number]
}

/**
 * All bundled and under the OFL or Apache licence, so exports work offline and may be used commercially.
 * Where a font has no bold or italic of its own, the browser thickens or slants the normal one.
 */
export const FONTS: FontOption[] = [
  { family: 'Instrument Serif', name: 'Instrument Serif', group: 'Serif' },
  { family: 'Playfair Display Variable', name: 'Playfair Display', group: 'Serif' },
  { family: 'Cormorant Garamond Variable', name: 'Cormorant Garamond', group: 'Serif' },
  { family: 'DM Serif Display', name: 'DM Serif Display', group: 'Serif' },
  { family: 'Bodoni Moda Variable', name: 'Bodoni Moda', group: 'Serif' },
  { family: 'Abril Fatface', name: 'Abril Fatface', group: 'Serif' },
  { family: 'Schibsted Grotesk Variable', name: 'Schibsted Grotesk', group: 'Sans' },
  { family: 'Montserrat Variable', name: 'Montserrat', group: 'Sans' },
  { family: 'Space Grotesk Variable', name: 'Space Grotesk', group: 'Sans' },
  { family: 'Unbounded Variable', name: 'Unbounded', group: 'Sans' },
  { family: 'Anton', name: 'Anton', group: 'Poster' },
  { family: 'Bebas Neue', name: 'Bebas Neue', group: 'Poster' },
  { family: 'League Gothic', name: 'League Gothic', group: 'Poster' },
  { family: 'Shrikhand', name: 'Shrikhand', group: 'Poster' },
  { family: 'Bagel Fat One', name: 'Bagel Fat One', group: 'Poster' },
  { family: 'Caveat', name: 'Caveat', group: 'Handwriting' },
  { family: 'Dancing Script Variable', name: 'Dancing Script', group: 'Handwriting' },
  { family: 'Permanent Marker', name: 'Permanent Marker', group: 'Handwriting' },
  { family: 'Reenie Beanie', name: 'Reenie Beanie', group: 'Handwriting' },
  { family: 'Homemade Apple', name: 'Homemade Apple', group: 'Handwriting' },
  { family: 'Pinyon Script', name: 'Pinyon Script', group: 'Handwriting' },
  { family: 'Courier Prime', name: 'Courier Prime', group: 'Typewriter' },
  { family: 'Special Elite', name: 'Special Elite', group: 'Typewriter' },
  { family: 'Space Mono', name: 'Space Mono', group: 'Typewriter' },
  { family: 'VT323', name: 'VT323', group: 'Typewriter' },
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
