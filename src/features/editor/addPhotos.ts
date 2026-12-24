import { autoFill, patchElement } from '@/core/elements'
import { DEFAULT_CROP } from '@/core/crop'
import { createPhoto } from '@/core/factory'
import { artboardSize, slideHeight, slideIndexAt } from '@/core/geometry'
import { SLIDE_WIDTH, type Doc } from '@/core/types'
import type { Photo } from '@/canvas/photo'
import { useEditor } from '@/state/editor'
import { usePhotos } from '@/state/photos'
import { importPhotos } from '@/storage/assets'

/** The slide in the middle of the screen: where new things should land. */
export function visibleSlide(): number {
  const { viewport, screen, history } = useEditor.getState()
  const centre = (screen.width / 2 - viewport.x) / viewport.scale
  return slideIndexAt(centre, history.present.slides.length)
}

/** Places photos freely, one per slide from `firstSlide`, wrapping round with a small offset. */
function scatter(doc: Doc, assetIds: string[], firstSlide: number, photos: Map<string, Photo>) {
  const height = slideHeight(doc)
  const count = doc.slides.length
  return assetIds.flatMap((assetId, i) => {
    const photo = photos.get(assetId)
    if (!photo) return []
    const scale = Math.min((SLIDE_WIDTH * 0.8) / photo.width, (height * 0.8) / photo.height)
    const offset = Math.floor((firstSlide + i) / count) * 24
    return createPhoto({
      assetId,
      x: (((firstSlide + i) % count) + 0.5) * SLIDE_WIDTH + (offset % 120),
      y: artboardSize(doc).height / 2 + (offset % 120),
      width: photo.width * scale,
      height: photo.height * scale,
    })
  })
}

/**
 * Imports files and places them: the first in `targetId` if given, then into empty frames in
 * reading order, then freely on the canvas. The whole batch is one undo step.
 * Returns the names of files that could not be read.
 */
export async function addPhotos(files: File[], targetId: string | null): Promise<string[]> {
  const { assetIds, failed } = await importPhotos(files)
  await placePhotos(assetIds, targetId)
  return failed
}

/** Places photos that are on the device already, in the same way. */
export async function placePhotos(assetIds: string[], targetId: string | null): Promise<void> {
  await usePhotos.getState().ensure(assetIds)
  if (assetIds.length === 0) return

  const firstSlide = visibleSlide()
  const { apply, history, add } = useEditor.getState()
  const hasFrame = history.present.elements.some(
    (element) => element.type === 'photo' && (element.id === targetId || !element.assetId),
  )
  const photos = new Map(usePhotos.getState().photos)

  if (!hasFrame && assetIds.length === 1) {
    const [element] = scatter(history.present, assetIds, firstSlide, photos)
    if (element) add(element)
    return
  }
  apply((doc) => {
    let rest = assetIds
    if (targetId && doc.elements.some((element) => element.id === targetId)) {
      const [assetId, ...others] = assetIds
      doc = patchElement(doc, targetId, {
        assetId,
        crop: DEFAULT_CROP,
        flipX: false,
        flipY: false,
      })
      rest = others
    }
    const filled = autoFill(doc, rest)
    return {
      ...filled.doc,
      elements: [
        ...filled.doc.elements,
        ...scatter(filled.doc, filled.leftover, firstSlide, photos),
      ],
    }
  })
}
