import { createDoc, createPhoto, createShape, createText, type PhotoInit } from './factory'
import type { Background, Doc, PhotoElement, Ratio, ShapeElement, TextElement } from './types'

export const TEMPLATE_CATEGORIES = ['Photo dump', 'Minimal', 'Film', 'Editorial'] as const
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number]

type Placement = 'x' | 'y' | 'width' | 'height'
type Layer<T extends TextElement | ShapeElement> = Pick<T, 'type' | Placement> &
  Partial<Omit<T, 'id' | 'type' | Placement>>

type PhotoLayer = Pick<PhotoElement, 'type' | Placement> &
  Omit<PhotoInit, 'id' | 'type' | Placement>

/** A template file: only the fields that differ from the defaults in factory.ts. */
export interface Template {
  id: string
  name: string
  category: TemplateCategory
  ratio: Ratio
  slideCount: number
  background: Background
  layers: (PhotoLayer | Layer<TextElement> | Layer<ShapeElement>)[]
}

export const photoCount = (template: Template): number =>
  template.layers.filter((layer) => layer.type === 'photo').length

/** Turns a template into a fresh, fully editable document. */
export function instantiateTemplate(template: Template): Doc {
  return createDoc({
    ratio: template.ratio,
    slideCount: template.slideCount,
    background: template.background,
    elements: template.layers.map((layer) => {
      switch (layer.type) {
        case 'photo':
          return createPhoto(layer)
        case 'text':
          return createText(layer)
        case 'shape':
          return createShape(layer)
      }
    }),
  })
}
