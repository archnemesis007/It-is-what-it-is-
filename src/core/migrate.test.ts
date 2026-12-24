import { expect, it } from 'vitest'
import {
  createDoc,
  createPhoto,
  createProject,
  createShape,
  createSticker,
  createText,
} from './factory'
import { migrateProject } from './migrate'
import { STICKERS } from './stickerArt'
import { SCHEMA_VERSION, type Project } from './types'

const shadow = { color: '#15181a', opacity: 0.3, blur: 14, distance: 6, angle: 90 }

const current = createProject(
  'Trip',
  createDoc({
    elements: [
      createPhoto({ x: 1, y: 2, width: 3, height: 4, shadow }),
      createText({ x: 5, y: 6, width: 7, height: 8 }),
      createShape({ x: 9, y: 10, width: 11, height: 12 }),
    ],
  }),
)

/** The same project as an earlier version of the app would have saved it. */
function asVersion(version: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 12 | 13 | 14): Project {
  const saved = structuredClone(current)
  saved.schemaVersion = version
  for (const element of saved.doc.elements as unknown as Record<string, unknown>[]) {
    if (element.type === 'shape') delete element.border
    if (element.type === 'text' && version < 14) {
      for (const key of ['gradient', 'flow', 'curve']) delete element[key]
    }
    if (element.type === 'text' && version < 13) {
      for (const key of ['bold', 'italic', 'underline', 'strike', 'letterCase', 'outline']) {
        delete element[key]
      }
    }
    if (version >= 9) continue
    if (element.shadow) element.shadow = { color: '#15181a', opacity: 0.3, blur: 14, x: 0, y: 6 }
    if (version === 8) continue
    for (const part of [element.crop, element.border] as Record<string, unknown>[]) {
      for (const key of ['angle', 'fit', 'style', 'chin']) delete part?.[key]
    }
    if (version < 7) delete element.look
    if (version < 6 && element.adjustments)
      element.adjustments = { exposure: 0, contrast: 0, saturation: 0 }
    if (version < 5) delete element.adjustments
    if (version < 4) {
      delete element.flipX
      delete element.flipY
      delete element.background
    }
    if (version < 3) delete element.group
    if (version < 2) delete element.hidden
  }
  return saved
}

it('opens drafts saved by every earlier version', () => {
  // 1: before layers could be hidden. 2: before elements could be grouped.
  // 3: before photos could be flipped and text could have a background.
  expect(migrateProject(asVersion(1))).toEqual(current)
  expect(migrateProject(asVersion(2))).toEqual(current)
  // 4: before photos could be adjusted.
  expect(migrateProject(asVersion(3))).toEqual(current)
  expect(migrateProject(asVersion(4))).toEqual(current)
  // 5: when there were only three photo sliders.
  expect(migrateProject(asVersion(5))).toEqual(current)
  // 6: before looks.
  expect(migrateProject(asVersion(6))).toEqual(current)
  // 7: before straightening, fitting and border styles.
  expect(migrateProject(asVersion(7))).toEqual(current)
  // 8: when shadows kept how far they fell across and down.
  expect(migrateProject(asVersion(8))).toEqual(current)
  // 9: before stickers.
  expect(migrateProject(asVersion(9))).toEqual(current)
  // 12: before text styles.
  expect(migrateProject(asVersion(12))).toEqual(current)
  // 13: before curved text and gradients.
  expect(migrateProject(asVersion(13))).toEqual(current)
  // 14: before shapes could have borders.
  expect(migrateProject(asVersion(14))).toEqual(current)
})

it('opens drafts from before stickers could show a number', () => {
  const doc = createDoc({ elements: [createSticker(STICKERS[0]!, { x: 1, y: 2 })] })
  const now = createProject('Trip', doc)
  const saved = structuredClone(now)
  saved.schemaVersion = 10
  delete (saved.doc.elements[0] as unknown as Record<string, unknown>).number
  expect(migrateProject(saved)).toEqual(now)
})

it('leaves current drafts alone and refuses newer ones', () => {
  expect(migrateProject(current)).toBe(current)
  expect(() => migrateProject({ ...current, schemaVersion: SCHEMA_VERSION + 1 })).toThrow('newer')
})
