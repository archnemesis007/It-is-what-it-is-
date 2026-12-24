/**
 * The document model. Everything here is plain JSON: undo, autosave, duplicate, templates and
 * export all work on this one shape. Never store a Blob, DOM node, Konva node or function in it.
 *
 * Coordinates are logical pixels on ONE continuous artboard. x runs from 0 to
 * slideCount * SLIDE_WIDTH. Elements never record which slide they are on.
 */

/** Bump when the shape changes, and add a step to core/migrate.ts. */
export const SCHEMA_VERSION = 15

/** Every slide is this wide in logical px, whatever its ratio. Export multiplies by EXPORT_SCALE. */
export const SLIDE_WIDTH = 360
/** 360 * 3 = 1080 px, Instagram's full-resolution width. */
export const EXPORT_SCALE = 3
export const MAX_SLIDES = 20

export type Ratio = '4:5' | '3:4' | '1:1' | '9:16'

export const SLIDE_HEIGHT: Record<Ratio, number> = {
  '4:5': 450,
  '3:4': 480,
  '1:1': 360,
  '9:16': 640,
}

export type TextureName = 'paper' | 'linen' | 'concrete' | 'grain' | 'notebook' | 'crumpled'

/** Drawn over the colour, gradient or photo, whatever that is. */
export interface Texture {
  name: TextureName
  /** 0 to 100. */
  strength: number
}

export interface PhotoBackground {
  type: 'photo'
  assetId: string
  /** 0 to 100. */
  blur: number
  /** 0 to 100, where 100 is black. */
  dim: number
  /** Which part shows if it does not all fit: 0 = left or top, 100 = right or bottom. */
  position: number
  /** Drawn again on every slide, instead of once across them all. */
  repeat: boolean
}

export interface GradientBackground {
  type: 'gradient'
  /** Two to six colours. */
  stops: string[]
  /** Where each colour sits, 0 to 100. Missing means spread evenly. */
  at?: number[]
  /** In degrees: 0 = left to right, 90 = top to bottom. A round one ignores it. */
  angle: number
  /** Runs from the middle outwards instead of in a straight line. */
  radial?: boolean
}

export type Background = { texture?: Texture } & (
  { type: 'solid'; color: string } | GradientBackground | PhotoBackground
)

export type BlendMode =
  'normal' | 'multiply' | 'screen' | 'overlay' | 'darken' | 'lighten' | 'soft-light'

export interface Shadow {
  color: string
  opacity: number
  blur: number
  /** How far it falls, in logical px. */
  distance: number
  /** Which way, in degrees: 0 = right, 90 = down. Turning the element does not change it. */
  angle: number
}

interface ElementBase {
  id: string
  /** Centre of the element, so rotating or resizing never moves its anchor. */
  x: number
  y: number
  width: number
  height: number
  /** Degrees, clockwise. */
  rotation: number
  /** 0 to 1. */
  opacity: number
  blend: BlendMode
  locked: boolean
  /** Hidden elements stay in the document but are never drawn, filled or exported. */
  hidden: boolean
  /** Elements that share an id are selected and moved together. */
  group: string | null
  shadow?: Shadow
}

/**
 * Which part of a photo shows inside its frame. Normalised, so it is independent of frame size and
 * of whether the proxy or the original is being drawn.
 */
export interface Crop {
  /** 1 = the photo just covers the frame, or just fits inside it if `fit` is on. */
  zoom: number
  /** The point of the photo (0 to 1) that sits at the frame centre. */
  focusX: number
  focusY: number
  /** Straightening: degrees clockwise that the photo is turned inside its frame. -45 to 45. */
  angle: number
  /** Shows the whole photo, even if that leaves gaps. Otherwise the photo always fills the frame. */
  fit: boolean
}

/**
 * Changes to how a photo looks. The original is never altered. 0 is always "no change". The first group
 * runs from -100 to 100, the second from 0 to 100.
 */
export interface Adjustments {
  exposure: number
  brightness: number
  contrast: number
  highlights: number
  shadows: number
  saturation: number
  vibrance: number
  /** Below 0 is cooler. */
  warmth: number
  /** Below 0 is greener, above is pinker. */
  tint: number

  fade: number
  grain: number
  vignette: number
  sharpen: number
  blur: number
}

export type LookName = 'clean' | 'film' | 'disposable' | 'golden' | 'mono' | 'moody' | 'faded'

/** A ready-made style. It adds to the photo's own adjustments and never overwrites them. */
export interface Look {
  name: LookName
  /** 0 to 100. */
  intensity: number
}

export type Mask =
  | 'rect'
  | 'ellipse'
  | 'arch'
  | 'diamond'
  | 'hexagon'
  | 'star'
  | 'heart'
  | 'blob'
  | 'flower'
  | 'cloud'
  | 'triangle'
  | 'half'
  | 'slant'
  | 'plus'
  | 'burst'
  | 'bubble'
  | 'torn'
  | 'stamp'
  | 'film'
  | 'phone'

export interface Border {
  width: number
  color: string
  style: 'solid' | 'dashed' | 'double'
  /** Extra height at the bottom, as on a polaroid. See `canHaveChin`. */
  chin: number
}

export interface PhotoElement extends ElementBase {
  type: 'photo'
  /** null = an empty frame waiting for a photo. */
  assetId: string | null
  crop: Crop
  /** Mirrors the photo inside its frame. The frame itself does not change. */
  flipX: boolean
  flipY: boolean
  adjustments: Adjustments
  look: Look | null
  mask: Mask
  cornerRadius: number
  border: Border
  /** Tone shown while the frame is empty. Never exported. */
  placeholder: string
}

/** Colour behind text. It hugs the lines, inside the element's box. */
export interface TextBackground {
  /** box: one block. pill: the same with round ends. lines: a strip behind each line. */
  style: 'box' | 'pill' | 'lines'
  color: string
  opacity: number
  /** Multiple of fontSize, so it grows with the text. */
  padding: number
}

export type LetterCase = 'typed' | 'upper' | 'lower' | 'title'

export interface TextOutline {
  color: string
  /** How far it reaches out of the letters, as a part of fontSize. */
  width: number
}

/** A second colour that the text's own colour runs into. */
export interface TextGradient {
  color: string
  /** 0 runs left to right, 90 top to bottom. */
  angle: number
}

export interface TextElement extends ElementBase {
  type: 'text'
  text: string
  fontFamily: string
  fontSize: number
  color: string
  align: 'left' | 'center' | 'right' | 'justify'
  bold: boolean
  italic: boolean
  underline: boolean
  strike: boolean
  letterCase: LetterCase
  /** Extra space between letters, in logical px. */
  letterSpacing: number
  /** Multiple of fontSize. */
  lineHeight: number
  background: TextBackground | null
  outline: TextOutline | null
  gradient: TextGradient | null
  /** Curved and stacked text only breaks where it was typed to, and its box fits the letters. */
  flow: 'straight' | 'curved' | 'stacked'
  /** In degrees, from -360 to 360. Above 0 arches up. Kept when `flow` is not curved. */
  curve: number
}

export type LineName = 'line' | 'line-dashed' | 'line-dotted' | 'line-wave' | 'line-arrow'

/** Every solid shape is also a frame shape, so that one can become the other. */
export type ShapeName = Exclude<Mask, 'film' | 'phone'> | LineName

export interface ShapeElement extends ElementBase {
  type: 'shape'
  /** Lines run along the middle of their box. Its height is how thick they are. */
  shape: ShapeName
  /** null = only the border shows. Never null for a line. */
  fill: string | null
  cornerRadius: number
  /** Lines ignore it. */
  border: Border
}

export interface StickerElement extends ElementBase {
  type: 'sticker'
  /** The id of a drawing in stickerArt.ts. */
  sticker: string
  /** One colour, or two for drawings with a pattern. */
  colors: string[]
  /** Mirrors the drawing inside its box. */
  flipX: boolean
  flipY: boolean
  /** "2026-12-05", for stickers that show a date. */
  date: string | null
  /** 0 to 999, for stickers that show a number. */
  number: number | null
}

export type OverlayId =
  | 'leak-warm'
  | 'leak-corner'
  | 'leak-streak'
  | 'leak-prism'
  | 'leak-dusk'
  | 'leak-bokeh'
  | 'dust-specks'
  | 'dust-scratches'
  | 'dust-hairs'
  | 'dust-grain'
  | 'shade-window'
  | 'shade-blinds'
  | 'shade-palm'
  | 'shade-branch'
  | 'shade-edges'
  | 'paper-grain'
  | 'paper-crumpled'
  | 'paper-folded'
  | 'paper-aged'

/** A see-through effect over whatever is behind it. Taps go through to that, unless it is selected. */
export interface OverlayElement extends ElementBase {
  type: 'overlay'
  overlay: OverlayId
  /** None, one or two. */
  colors: string[]
  flipX: boolean
  flipY: boolean
}

export type Element = PhotoElement | TextElement | ShapeElement | StickerElement | OverlayElement

export interface Slide {
  id: string
  /** Overrides the document background on this slide only. */
  background?: Background
}

/** Everything undo covers. */
export interface Doc {
  /** carousel: slides swipe sideways. grid: rows of posts forming one picture on a profile. */
  mode: 'carousel' | 'grid'
  ratio: Ratio
  /** Columns of the artboard, left to right. */
  slides: Slide[]
  /** Always 1 in carousel mode. */
  rows: number
  background: Background
  /** Paint order: index 0 is at the back. */
  elements: Element[]
}

export interface Project {
  schemaVersion: number
  id: string
  name: string
  createdAt: number
  updatedAt: number
  doc: Doc
}
