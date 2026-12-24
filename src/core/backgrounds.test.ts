import { expect, it } from 'vitest'
import { backdropsOf, createPhotoBackground, photoBoxes } from './backgrounds'
import { assetIdsIn } from './elements'
import { createDoc, createPhoto } from './factory'

const doc = createDoc({ slideCount: 3, background: createPhotoBackground('sea') })
doc.slides[1]!.background = createPhotoBackground('hills')

it('draws the background of the whole design first, then those of single slides', () => {
  expect(backdropsOf(doc).map(({ box, background }) => [box, 'assetId' in background && background.assetId])).toEqual([
    [{ x: 0, y: 0, width: 1080, height: 450 }, 'sea'],
    [{ x: 360, y: 0, width: 360, height: 450 }, 'hills'],
  ]) // prettier-ignore
})

it('runs a photo across all the slides, or starts it again on each', () => {
  const box = { x: 0, y: 0, width: 1080, height: 450 }
  const photo = createPhotoBackground('sea')
  expect(photoBoxes(doc, box, photo)).toEqual([box])
  const boxes = photoBoxes(doc, box, { ...photo, repeat: true })
  expect(boxes.map(({ x, width }) => [x, width])).toEqual([
    [0, 360],
    [360, 360],
    [720, 360],
  ])
})

it('counts background photos as in use, so they are kept', () => {
  const photo = createPhoto({ assetId: 'sea', x: 0, y: 0, width: 10, height: 10 })
  expect(assetIdsIn({ ...doc, elements: [photo] })).toEqual(['sea', 'hills'])
})
