import { artboardSize, slideHeight, type Point } from './geometry'
import {
  SLIDE_WIDTH,
  type BlendMode,
  type Doc,
  type Element,
  type OverlayElement,
  type OverlayId,
} from './types'

export type OverlayCategory = 'Light' | 'Dust' | 'Shadows' | 'Paper'

export const OVERLAY_CATEGORIES: OverlayCategory[] = ['Light', 'Dust', 'Shadows', 'Paper']

export interface Overlay {
  name: string
  category: OverlayCategory
  /** What makes it look right: light is added with Screen, and shade with Multiply. */
  blend: BlendMode
  opacity: number
  /** Starting colours, which can be changed. Empty if it has none to change. */
  colors: string[]
}

const light = (name: string, colors: string[], opacity = 0.9): Overlay => ({
  ...{ name, colors, opacity, category: 'Light', blend: 'screen' },
})
const dust = (name: string, opacity: number, blend: BlendMode = 'screen'): Overlay => ({
  ...{ name, opacity, blend, category: 'Dust', colors: blend === 'screen' ? ['#ffffff'] : [] },
})
const shade = (name: string, opacity: number): Overlay => ({
  ...{ name, opacity, category: 'Shadows', blend: 'multiply', colors: ['#231f2e'] },
})
const paper = (name: string, color: string, opacity = 1): Overlay => ({
  ...{ name, opacity, category: 'Paper', blend: 'multiply', colors: [color] },
})

/**
 * The drawings are in canvas/overlayArt.ts. Drafts store only the id, so once the app has users never
 * rename one or change how it looks; add a new one.
 */
export const OVERLAYS: Record<OverlayId, Overlay> = {
  'leak-warm': light('Warm leak', ['#ff7a2a', '#e0243a']),
  'leak-corner': light('Corner flare', ['#ffc25c', '#ff5a36']),
  'leak-streak': light('Light streak', ['#ff9d4d', '#d8325f']),
  'leak-prism': light('Prism', [], 0.7),
  'leak-dusk': light('Dusk glow', ['#ff7f8f', '#7b5cff'], 0.7),
  'leak-bokeh': light('Soft lights', ['#ffcf87', '#ff9a76'], 0.7),
  'dust-specks': dust('Dust', 0.8),
  'dust-scratches': dust('Scratches', 0.6),
  'dust-hairs': dust('Hairs', 0.7),
  'dust-grain': dust('Film grain', 0.6, 'overlay'),
  'shade-window': shade('Window', 0.55),
  'shade-blinds': shade('Blinds', 0.5),
  'shade-palm': shade('Palm leaves', 0.5),
  'shade-branch': shade('Branch', 0.5),
  'shade-edges': shade('Dark edges', 0.7),
  'paper-grain': paper('Paper grain', '#ffffff'),
  'paper-crumpled': paper('Crumpled', '#ffffff'),
  'paper-folded': paper('Folded', '#fbf8f1'),
  'paper-aged': paper('Aged', '#ecd9b0', 0.85),
}

/** Undefined for one added in a newer version of the app. */
export const findOverlay = (id: string): Overlay | undefined =>
  Object.hasOwn(OVERLAYS, id) ? OVERLAYS[id as OverlayId] : undefined

/** Where an overlay goes to cover one slide, or everything if `slide` is null. */
export function covering(doc: Doc, slide: number | null) {
  const board = artboardSize(doc)
  if (slide === null) {
    return { ...board, x: board.width / 2, y: board.height / 2, rotation: 0 }
  }
  return {
    width: SLIDE_WIDTH,
    height: slideHeight(doc),
    x: (slide + 0.5) * SLIDE_WIDTH,
    y: slideHeight(doc) / 2,
    rotation: 0,
  }
}

/** Overlays let taps through, so this finds one where there is nothing else to tap. Skips locked ones. */
export function overlayAt(doc: Doc, { x, y }: Point): OverlayElement | undefined {
  const inside = (element: Element) => {
    const angle = (-element.rotation * Math.PI) / 180
    const [dx, dy] = [x - element.x, y - element.y]
    return (
      Math.abs(dx * Math.cos(angle) - dy * Math.sin(angle)) <= element.width / 2 &&
      Math.abs(dx * Math.sin(angle) + dy * Math.cos(angle)) <= element.height / 2
    )
  }
  return doc.elements.findLast(
    (element): element is OverlayElement =>
      element.type === 'overlay' && !element.hidden && !element.locked && inside(element),
  )
}
