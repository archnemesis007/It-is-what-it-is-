import {
  createDoc,
  createOverlay,
  createPhoto,
  createShape,
  createSticker,
  createText,
  newId,
  type PhotoInit,
  type ShapeInit,
} from './factory'
import { DEFAULT_CROP } from './crop'
import { gradientSlice } from './gradients'
import { regroupCopies } from './groups'
import { changeRatio } from './slides'
import { findSticker } from './stickers'
import {
  MAX_SLIDES,
  SLIDE_HEIGHT,
  SLIDE_WIDTH,
  type Background,
  type Doc,
  type OverlayElement,
  type PhotoElement,
  type Ratio,
  type ShapeElement,
  type StickerElement,
  type TextElement,
} from './types'

export const TEMPLATE_CATEGORIES = [
  'Photo dump',
  'Minimal',
  'Film',
  'Editorial',
  'Scrapbook',
  'Travel',
  'Love',
  'Stories',
  'Profile grid',
] as const
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number]

type Placement = 'x' | 'y' | 'width' | 'height'
type TextLayer = Pick<TextElement, 'type' | Placement> &
  Partial<Omit<TextElement, 'id' | 'type' | Placement>>

type ShapeLayer = Pick<ShapeElement, 'type' | Placement> &
  Omit<ShapeInit, 'id' | 'type' | Placement>

type PhotoLayer = Pick<PhotoElement, 'type' | Placement> &
  Omit<PhotoInit, 'id' | 'type' | Placement>

type StickerLayer = Pick<StickerElement, 'type' | 'sticker' | 'x' | 'y'> &
  Partial<Omit<StickerElement, 'id' | 'type'>>

type OverlayLayer = Pick<OverlayElement, 'type' | 'overlay' | Placement> &
  Partial<Omit<OverlayElement, 'id' | 'type'>>

/** A template file: only the fields that differ from the defaults in factory.ts. */
export interface Template {
  id: string
  name: string
  category: TemplateCategory
  ratio: Ratio
  slideCount: number
  /** Makes it a profile grid with this many rows of posts. Those are 3 slides wide and 3:4. */
  rows?: number
  background: Background
  /** Slides with a background of their own, by position from 0. */
  slideBackgrounds?: Record<number, Background>
  /** Words to find it by that are not in its name or category. */
  tags?: string[]
  /** One of the ones to show first to someone who does not know what to choose. */
  pick?: boolean
  layers: (PhotoLayer | TextLayer | ShapeLayer | StickerLayer | OverlayLayer)[]
}

/** How many frames there are for photos. */
export const photoCount = (doc: Doc): number =>
  doc.elements.filter((element) => element.type === 'photo').length

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Whether every word someone typed is somewhere in what is known about a template. */
export function matchesSearch(search: string, about: (string | undefined)[]): boolean {
  const known = plain(about.filter(Boolean).join(' '))
  return plain(search)
    .split(/\s+/)
    .every((word) => known.includes(word))
}

/** Turns a template into a fresh, fully editable document. */
export function instantiateTemplate(template: Template): Doc {
  const doc = createDoc({
    ratio: template.ratio,
    slideCount: template.slideCount,
    ...(template.rows && { mode: 'grid', rows: template.rows }),
    background: template.background,
    elements: template.layers.map((layer) => {
      switch (layer.type) {
        case 'photo':
          return createPhoto(layer)
        case 'text':
          return createText(layer)
        case 'shape':
          return createShape(layer)
        case 'overlay':
          return createOverlay(layer)
        case 'sticker': {
          const sticker = findSticker(layer.sticker)
          if (!sticker) throw new Error(`No sticker called ${layer.sticker}`)
          return createSticker(sticker, layer)
        }
      }
    }),
  })
  const own = template.slideBackgrounds
  if (!own) return doc
  return {
    ...doc,
    slides: doc.slides.map((slide, i) => (own[i] ? { ...slide, background: own[i] } : slide)),
  }
}

/** Takes the photos out of their frames, so that a design can be used again with other ones. */
export const withoutPhotos = (doc: Doc): Doc => ({
  ...doc,
  elements: doc.elements.map((element) =>
    element.type === 'photo' ? { ...element, assetId: null, crop: DEFAULT_CROP } : element,
  ),
})

/** Whether another document's slides can go after this one's. Only carousels have slides in a row. */
export const canAppend = (doc: Doc, added: Doc): boolean =>
  doc.mode === 'carousel' &&
  added.mode === 'carousel' &&
  (isBlank(doc) || doc.slides.length + added.slides.length <= MAX_SLIDES)

/** Nothing made yet, so a template can take its place instead of following empty slides. */
const isBlank = (doc: Doc) => doc.elements.length === 0

/** Adds another document's slides after the last one, in the shape these slides have. */
export function appendDoc(doc: Doc, added: Doc): Doc {
  if (!canAppend(doc, added)) return doc
  const fitted = changeRatio(added, doc.ratio)
  const size = { width: SLIDE_WIDTH, height: SLIDE_HEIGHT[doc.ratio] }
  if (isBlank(doc)) {
    return { ...doc, background: added.background, slides: added.slides, elements: fitted.elements }
  }
  const start = doc.slides.length * SLIDE_WIDTH
  return {
    ...doc,
    slides: [
      ...doc.slides,
      ...added.slides.map(({ background = added.background }, i) => ({
        id: newId(),
        background:
          background === added.background && background.type === 'gradient'
            ? gradientSlice(background, i, added.slides.length, size)
            : background,
      })),
    ],
    elements: [
      ...doc.elements,
      ...regroupCopies(
        fitted.elements.map((element) => ({ ...element, id: newId(), x: element.x + start })),
      ),
    ],
  }
}
