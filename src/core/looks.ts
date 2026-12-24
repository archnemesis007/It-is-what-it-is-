import { NO_ADJUSTMENTS } from './adjustments'
import { clamp } from './geometry'
import type { Adjustments, Doc, Look, LookName, PhotoElement } from './types'

/**
 * What each look adds at full intensity. Drafts store only the name, so changing these numbers changes
 * pictures people have already made. To improve one after launch, add a new look instead.
 */
export const LOOKS: Record<LookName, Partial<Adjustments>> = {
  clean: {
    exposure: 8,
    brightness: 6,
    contrast: 8,
    highlights: -15,
    shadows: 22,
    vibrance: 16,
    sharpen: 18,
  },
  film: {
    contrast: 12,
    highlights: -25,
    shadows: 18,
    saturation: -14,
    warmth: 12,
    tint: -10,
    fade: 30,
    grain: 30,
    vignette: 12,
  },
  disposable: {
    exposure: 16,
    contrast: 34,
    highlights: 15,
    saturation: 14,
    warmth: 14,
    tint: 12,
    fade: 10,
    grain: 45,
    vignette: 48,
    blur: 3,
  },
  golden: { exposure: 8, highlights: -15, shadows: 16, vibrance: 18, warmth: 52, tint: 8, fade: 8 },
  mono: { saturation: -100, contrast: 30, shadows: 8, grain: 14, vignette: 14 },
  moody: {
    exposure: -22,
    contrast: 20,
    highlights: -25,
    saturation: -30,
    warmth: -16,
    fade: 14,
    vignette: 40,
  },
  faded: { brightness: 10, contrast: -22, saturation: -28, warmth: 6, fade: 65 },
}

/** What to draw a photo with: its look at the chosen intensity, plus its own adjustments. */
export function settingsOf({ adjustments, look }: PhotoElement): Adjustments {
  if (!look) return adjustments
  const preset = { ...NO_ADJUSTMENTS, ...LOOKS[look.name] }
  const settings = { ...adjustments }
  for (const name of Object.keys(settings) as (keyof Adjustments)[]) {
    // The sliders that only go up can never fall below 0, as nothing takes away from them.
    settings[name] = clamp(settings[name] + (preset[name] * look.intensity) / 100, -100, 100)
  }
  // Multiplied, so that more saturation cannot bring colour back into a black and white look.
  const own = 1 + adjustments.saturation / 100
  const added = 1 + (preset.saturation * look.intensity) / 10_000
  settings.saturation = clamp((own * added - 1) * 100, -100, 100)
  return settings
}

/** What Copy style takes: how the photo looks, not its frame, size or place. */
export type PhotoStyle = Pick<PhotoElement, 'adjustments' | 'look'>

export const styleOf = ({ adjustments, look }: PhotoElement): PhotoStyle => ({ adjustments, look })

/** Locked photos are left as they are. */
const canRestyle = (element: Doc['elements'][number]): element is PhotoElement =>
  element.type === 'photo' && !element.locked

/** Restyles these photos, or every photo. Empty frames count, so photos added later will match. */
export const restylePhotos = (doc: Doc, style: Partial<PhotoStyle>, ids?: string[]): Doc => ({
  ...doc,
  elements: doc.elements.map((element) =>
    canRestyle(element) && (!ids || ids.includes(element.id)) ? { ...element, ...style } : element,
  ),
})

const sameLook = (a: Look | null, b: Look | null) =>
  a?.name === b?.name && a?.intensity === b?.intensity

/** Whether every photo that can change has this look already. */
export const isLookOnAll = (doc: Doc, look: Look | null): boolean =>
  doc.elements.filter(canRestyle).every((photo) => sameLook(photo.look, look))
