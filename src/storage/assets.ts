import { newId } from '@/core/factory'
import { extractPalette } from '@/core/palette'
import { db, type AssetRecord } from './db'

const PROXY_EDGE = 1200
const PALETTE_EDGE = 64

export function drawScaled(
  source: ImageBitmap | HTMLCanvasElement,
  maxEdge: number,
): HTMLCanvasElement {
  const scale = Math.min(1, maxEdge / Math.max(source.width, source.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(source.width * scale))
  canvas.height = Math.max(1, Math.round(source.height * scale))
  const context = canvas.getContext('2d')!
  context.imageSmoothingQuality = 'high'
  context.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas
}

export const canvasToBlob = (
  canvas: HTMLCanvasElement,
  type: string,
  quality?: number,
): Promise<Blob> =>
  new Promise((resolve, reject) => {
    // Chrome leaves toBlob until the page is idle, and can take 7 seconds to give up waiting. This
    // blocks the page for a moment instead, so it is only for when toBlob has not come back.
    const impatient = setTimeout(() => {
      fetch(canvas.toDataURL(type, quality))
        .then((response) => response.blob())
        // toBlob is still on its way.
        .then(resolve, () => undefined)
    }, 300)
    canvas.toBlob(
      (blob) => {
        clearTimeout(impatient)
        if (blob) resolve(blob)
        else reject(new Error('The image could not be encoded.'))
      },
      type,
      quality,
    )
  })

async function importPhoto(file: File): Promise<AssetRecord> {
  // createImageBitmap applies EXIF rotation, so width and height are as the user sees the photo.
  const bitmap = await createImageBitmap(file)
  try {
    const small = drawScaled(bitmap, PALETTE_EDGE)
    const { data } = small.getContext('2d')!.getImageData(0, 0, small.width, small.height)
    const asset: AssetRecord = {
      id: newId(),
      original: file,
      // PNG and WebP may be transparent, which JPEG would turn black.
      proxy: await canvasToBlob(
        drawScaled(bitmap, PROXY_EDGE),
        file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png',
        0.85,
      ),
      width: bitmap.width,
      height: bitmap.height,
      palette: extractPalette(data),
      createdAt: Date.now(),
    }
    await (await db()).add('assets', asset)
    return asset
  } finally {
    bitmap.close()
  }
}

export interface ImportResult {
  /** In the order the files were given. */
  assetIds: string[]
  /** Names of files this browser could not read, e.g. HEIC outside Safari. */
  failed: string[]
}

/** Imports one at a time: decoding many large photos at once can crash a mobile tab. */
export async function importPhotos(files: File[]): Promise<ImportResult> {
  const result: ImportResult = { assetIds: [], failed: [] }
  for (const file of files) {
    try {
      result.assetIds.push((await importPhoto(file)).id)
    } catch (error) {
      if (error instanceof DOMException && error.name === 'QuotaExceededError') throw error
      result.failed.push(file.name)
    }
  }
  return result
}

export type TrayPhoto = Pick<AssetRecord, 'id' | 'proxy'>

/** Small copies of every photo on this device, newest first. Reading them does not load the originals. */
export async function listPhotos(): Promise<TrayPhoto[]> {
  const photos = await (await db()).getAll('assets')
  return photos
    .toSorted((a, b) => b.createdAt - a.createdAt)
    .map(({ id, proxy }) => ({ id, proxy }))
}

export async function getAsset(id: string): Promise<AssetRecord | undefined> {
  return (await db()).get('assets', id)
}
