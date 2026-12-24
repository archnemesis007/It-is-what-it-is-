import { NO_ADJUSTMENTS } from './adjustments'
import {
  SCHEMA_VERSION,
  type Doc,
  type PhotoElement,
  type Project,
  type ShapeElement,
  type Slide,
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

type Placement = { x: number; y: number; width: number; height: number }

export function createPhoto(init: Placement & Partial<PhotoElement>): PhotoElement {
  return {
    ...base(),
    type: 'photo',
    assetId: null,
    crop: { zoom: 1, focusX: 0.5, focusY: 0.5 },
    flipX: false,
    flipY: false,
    adjustments: NO_ADJUSTMENTS,
    look: null,
    mask: 'rect',
    cornerRadius: 0,
    border: { width: 0, color: '#ffffff' },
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
    letterSpacing: 0,
    lineHeight: 1.1,
    background: null,
    ...init,
  }
}

export function createShape(init: Placement & Partial<ShapeElement>): ShapeElement {
  return { ...base(), type: 'shape', shape: 'rect', fill: '#15181a', cornerRadius: 0, ...init }
}
