import '@fontsource/anton/400.css'
import '@fontsource/caveat/400.css'
import '@fontsource/courier-prime/400.css'
import '@fontsource/instrument-serif/400.css'
import '@fontsource-variable/schibsted-grotesk/wght.css'

export interface FontOption {
  /** CSS family name, stored in documents. Never rename one that has shipped. */
  family: string
  label: string
}

/** All bundled and OFL-licensed, so exports work offline and may be used commercially. */
export const FONTS: FontOption[] = [
  { family: 'Instrument Serif', label: 'Serif' },
  { family: 'Schibsted Grotesk Variable', label: 'Sans' },
  { family: 'Anton', label: 'Poster' },
  { family: 'Courier Prime', label: 'Typewriter' },
  { family: 'Caveat', label: 'Script' },
]

/**
 * Canvas text silently falls back to a system font if its font is not loaded yet, and does not
 * repaint later. Await this before measuring or drawing any text.
 */
export async function loadFonts(families: Iterable<string>, sample = 'Aa'): Promise<void> {
  await Promise.all(
    [...new Set(families)].map((family) => document.fonts.load(`32px "${family}"`, sample)),
  )
}
