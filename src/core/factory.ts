import { NO_ADJUSTMENTS } from './adjustments'
import { DEFAULT_CROP } from './crop'
import { DEFAULT_SHADOW } from './shadow'
import { OVERLAYS } from './overlays'
import type { Sticker } from './stickerArt'
import { today } from './stickers'
import {
  SCHEMA_VERSION,
  type Border,
  type Crop,
  type Doc,
  type OverlayElement,
  type PhotoElement,
  type Project,
  type ShapeElement,
  type Slide,
  type StickerElement,
  type TextElement,
} from './types'

/** Not crypto.randomUUID(): that is missing on plain http, e.g. a phone opening the dev server by IP. */
export const newId = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')

export const createSlide = (): Slide => ({ id: newId() })

export function createDoc(options: Partial<Doc> & { slideCount?: number } = {}): Doc {
  const { slideCount = 3, ...overrides } = options
  return {
    mode: 'carousel',
    ratio: '4:5',
    slides: Array.from({ length: slideCount }, createSlide),
    rows: 1,
    background: { type: 'solid', color: '#ffffff' },
    elements: [],
    ...overrides,
  }
}

export function createProject(name: string, doc: Doc): Project {
  const now = Date.now()
  return { schemaVersion: SCHEMA_VERSION, id: newId(), name, createdAt: now, updatedAt: now, doc }
}

const base = () => ({
  id: newId(),
  rotation: 0,
  opacity: 1,
  blend: 'normal' as const,
  locked: false,
  hidden: false,
  group: null,
})

export const NO_BORDER: Border = { width: 0, color: '#ffffff', style: 'solid', chin: 0 }

type Placement = { x: number; y: number; width: number; height: number }

/** Templates list only what differs, inside a border or crop too. */
export type PhotoInit = Partial<Omit<PhotoElement, 'border' | 'crop'>> & {
  border?: Partial<Border>
  crop?: Partial<Crop>
}

export function createPhoto({ border, crop, ...init }: Placement & PhotoInit): PhotoElement {
  return {
    ...base(),
    type: 'photo',
    assetId: null,
    crop: { ...DEFAULT_CROP, ...crop },
    flipX: false,
    flipY: false,
    adjustments: NO_ADJUSTMENTS,
    look: null,
    mask: 'rect',
    cornerRadius: 0,
    border: { ...NO_BORDER, ...border },
    placeholder: '#c9cdcf',
    ...init,
  }
}

export function createText(init: Placement & Partial<TextElement>): TextElement {
  return {
    ...base(),
    type: 'text',
    text: 'Your text',
    fontFamily: 'Instrument Serif',
    fontSize: 44,
    color: '#15181a',
    align: 'center',
    bold: false,
    italic: false,
    underline: false,
    strike: false,
    letterCase: 'typed',
    letterSpacing: 0,
    lineHeight: 1.1,
    background: null,
    outline: null,
    gradient: null,
    flow: 'straight',
    curve: 120,
    ...init,
  }
}

export type ShapeInit = Partial<Omit<ShapeElement, 'border'>> & { border?: Partial<Border> }

export function createShape({ border, ...init }: Placement & ShapeInit): ShapeElement {
  return {
    ...base(),
    type: 'shape',
    shape: 'rect',
    fill: '#15181a',
    cornerRadius: 0,
    border: { ...NO_BORDER, ...border },
    ...init,
  }
}

/** A sticker as it comes from the library, at the size it was drawn. */
export const createSticker = (
  { id, width, height, colors, dated, numbered, raised }: Sticker,
  init: Pick<Placement, 'x' | 'y'> & Partial<StickerElement>,
): StickerElement => ({
  ...base(),
  type: 'sticker',
  sticker: id,
  width,
  height,
  colors,
  flipX: false,
  flipY: false,
  date: dated ? today() : null,
  number: numbered ? 1 : null,
  ...(raised && { shadow: { ...DEFAULT_SHADOW, opacity: 0.25, blur: 10, distance: 4 } }),
  ...init,
})

export function createOverlay(
  init: Placement & Pick<OverlayElement, 'overlay'> & Partial<OverlayElement>,
): OverlayElement {
  const { blend, opacity, colors } = OVERLAYS[init.overlay]
  return { ...base(), type: 'overlay', blend, opacity, colors, flipX: false, flipY: false, ...init }
}
