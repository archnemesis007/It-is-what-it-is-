import JSZip from 'jszip'
import { bakeFailures } from '@/canvas/bake'
import { releaseCanvas, type Photo } from '@/canvas/photo'
import { loadDocFonts } from '@/canvas/text'
import { EXPORT_FILE_PREFIX } from '@/config/app'
import { backdropsOf, backgroundCrop, photoBoxes } from '@/core/backgrounds'
import { photoPlacement } from '@/core/crop'
import { windowOf } from '@/core/frames'
import { artboardSize, intersects } from '@/core/geometry'
import { elementsIn, slicesOf } from '@/core/slicing'
import { EXPORT_SCALE, type Doc } from '@/core/types'
import { canvasToBlob, drawScaled, getAsset } from '@/storage/assets'
import { renderSlice } from './renderSlice'

export type ExportFormat = 'jpg' | 'png'

const MIME: Record<ExportFormat, string> = { jpg: 'image/jpeg', png: 'image/png' }
const MAX_PHOTO_EDGE = 4096

/** Longest edge, in export px, that this photo is ever drawn at. More detail would be wasted. */
function neededEdge(doc: Doc, assetId: string, photo: { width: number; height: number }): number {
  const places = [
    ...doc.elements.flatMap((element) =>
      element.type === 'photo' && element.assetId === assetId
        ? photoPlacement(element.crop, photo, windowOf(element))
        : [],
    ),
    ...backdropsOf(doc).flatMap(({ box, background }) =>
      background.type === 'photo' && background.assetId === assetId
        ? photoPlacement(backgroundCrop(background), photo, photoBoxes(doc, box, background)[0]!)
        : [],
    ),
  ]
  const edges = places.map(({ width, height }) => Math.max(width, height) * EXPORT_SCALE)
  return Math.min(Math.ceil(Math.max(...edges)), MAX_PHOTO_EDGE)
}

async function loadOriginal(doc: Doc, assetId: string): Promise<Photo> {
  const asset = await getAsset(assetId)
  if (!asset) throw new Error('A photo in this project is missing from this device.')
  const bitmap = await createImageBitmap(asset.original)
  const image = drawScaled(bitmap, neededEdge(doc, assetId, asset))
  bitmap.close()
  return { image, width: asset.width, height: asset.height }
}

/**
 * Renders every slide from the original photos, in posting order. One slide is in memory at a time,
 * plus only the photos that slide uses.
 */
export async function exportSlides(
  doc: Doc,
  format: ExportFormat,
  onProgress: (done: number, total: number) => void,
  signal: AbortSignal,
): Promise<File[]> {
  await loadDocFonts(doc)
  const slices = slicesOf(doc)
  const photos = new Map<string, Photo>()
  const files: File[] = []

  for (const slice of slices) {
    onProgress(files.length, slices.length)
    const needed = new Set([
      ...elementsIn(doc, slice).flatMap((element) =>
        element.type === 'photo' && element.assetId ? [element.assetId] : [],
      ),
      ...backdropsOf(doc).flatMap(({ box, background }) =>
        background.type === 'photo' && intersects(box, slice) ? [background.assetId] : [],
      ),
    ])
    for (const [id, photo] of photos) {
      if (needed.has(id)) continue
      releaseCanvas(photo.image)
      photos.delete(id)
    }
    for (const id of needed) {
      if (!photos.has(id)) photos.set(id, await loadOriginal(doc, id))
      signal.throwIfAborted()
    }

    const failures = bakeFailures()
    const canvas = renderSlice(doc, slice, EXPORT_SCALE, photos)
    if (bakeFailures() > failures) {
      throw new Error(
        'This device could not apply a photo’s adjustments. Close other apps and try again.',
      )
    }
    const blob = await canvasToBlob(canvas, MIME[format], 0.94)
    releaseCanvas(canvas)
    signal.throwIfAborted()
    // Zero-padded so slide-10 sorts after slide-09 in every file manager and photo picker.
    const number = String(slice.order).padStart(2, '0')
    files.push(new File([blob], `${EXPORT_FILE_PREFIX}-${number}.${format}`, { type: blob.type }))
  }
  for (const photo of photos.values()) releaseCanvas(photo.image)
  onProgress(slices.length, slices.length)
  return files
}

export async function zipFiles(files: File[]): Promise<Blob> {
  const zip = new JSZip()
  for (const file of files) zip.file(file.name, file)
  // Images are already compressed; compressing again only costs time.
  return zip.generateAsync({ type: 'blob', compression: 'STORE' })
}

export function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** A small picture of the whole panorama, for draft and template lists. */
export async function renderThumbnail(
  doc: Doc,
  photos: ReadonlyMap<string, Photo> = new Map(),
): Promise<Blob> {
  await loadDocFonts(doc)
  const size = artboardSize(doc)
  // Both caps: a long panorama is only ever shown a few hundred px across, so its picture need not be either.
  const scale = Math.min(1, 540 / size.height, 1440 / size.width)
  const canvas = renderSlice(doc, { x: 0, y: 0, ...size }, scale, photos, 'tone')
  return canvasToBlob(canvas, 'image/jpeg', 0.85)
}

/** Quick slices for the preview, drawn from the photos already in memory. */
export async function* slidesFromProxies(
  doc: Doc,
  photos: ReadonlyMap<string, Photo>,
): AsyncGenerator<Blob> {
  for (const slice of slicesOf(doc)) {
    const canvas = renderSlice(doc, slice, 2, photos)
    const blob = await canvasToBlob(canvas, 'image/jpeg', 0.9)
    releaseCanvas(canvas)
    yield blob
  }
}
