import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { boundingBox, intersects } from '@/core/geometry'
import { instantiateTemplate, TEMPLATE_CATEGORIES } from '@/core/templates'
import { MAX_SLIDES, SLIDE_HEIGHT, SLIDE_WIDTH } from '@/core/types'
import { templates } from '.'

const LAYER_KEYS: Record<string, string[]> = {
  photo: ['assetId', 'crop', 'mask', 'cornerRadius', 'border', 'placeholder'],
  text: [
    'text',
    'fontFamily',
    'fontSize',
    'color',
    'align',
    'bold',
    'italic',
    'underline',
    'strike',
    'letterCase',
    'letterSpacing',
    'lineHeight',
    'background',
    'outline',
    'gradient',
    'flow',
    'curve',
  ],
  shape: ['shape', 'fill', 'cornerRadius', 'border'],
  sticker: ['sticker', 'colors', 'flipX', 'flipY', 'date', 'number'],
  overlay: ['overlay', 'colors', 'flipX', 'flipY'],
}
const SHARED_KEYS = [
  'type',
  'x',
  'y',
  'width',
  'height',
  'rotation',
  'opacity',
  'blend',
  'locked',
  'hidden',
  'shadow',
]

it('registers every template file under a unique id', () => {
  const files = readdirSync(new URL('.', import.meta.url)).filter((name) => name.endsWith('.json'))
  expect(templates.map(({ id }) => `${id}.json`).toSorted()).toEqual(files.toSorted())
})

it('has several in every category', () => {
  for (const category of TEMPLATE_CATEGORIES) {
    expect(
      templates.filter((template) => template.category === category).length,
      category,
    ).toBeGreaterThanOrEqual(3)
  }
})

it('says what a profile grid is', () => {
  for (const { rows, category, ratio, slideCount } of templates) {
    expect(rows !== undefined).toBe(category === 'Profile grid')
    if (rows) expect([ratio, slideCount]).toEqual(['3:4', 3])
  }
})

const fonts = readFileSync(new URL('../fonts.ts', import.meta.url), 'utf8')

describe.each(templates.map((template) => [template.name, template] as const))(
  '%s',
  (_name, template) => {
    it('has a valid header', () => {
      expect(Object.keys(SLIDE_HEIGHT)).toContain(template.ratio)
      expect(TEMPLATE_CATEGORIES).toContain(template.category)
      expect(template.slideCount).toBeGreaterThan(0)
      expect(template.slideCount).toBeLessThanOrEqual(MAX_SLIDES)
    })

    it('uses only known layer fields and bundled fonts', () => {
      for (const layer of template.layers) {
        const known = [...SHARED_KEYS, ...(LAYER_KEYS[layer.type] ?? [])]
        expect(Object.keys(layer).filter((key) => !known.includes(key))).toEqual([])
        if ('fontFamily' in layer) expect(fonts).toContain(`family: '${layer.fontFamily}'`)
      }
    })

    it('keeps every layer on the artboard and leaves photos empty', () => {
      const board = {
        x: 0,
        y: 0,
        width: template.slideCount * SLIDE_WIDTH,
        height: SLIDE_HEIGHT[template.ratio] * (template.rows ?? 1),
      }
      for (const element of instantiateTemplate(template).elements) {
        expect(intersects(boundingBox(element), board)).toBe(true)
        if (element.type === 'photo') expect(element.assetId).toBeNull()
      }
    })

    // A story of one slide has no cut line.
    it.skipIf(template.slideCount === 1)('has something crossing a cut line', () => {
      const crosses = instantiateTemplate(template).elements.some((element) => {
        const box = boundingBox(element)
        const last = Math.floor((box.x + box.width - 1) / SLIDE_WIDTH)
        return Math.floor((box.x + 1) / SLIDE_WIDTH) !== last
      })
      expect(crosses).toBe(true)
    })
  },
)
