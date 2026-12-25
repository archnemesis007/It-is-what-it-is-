import { newId } from '@/core/factory'
import { extractPalette } from '@/core/palette'
import { db, type AssetRecord } from './db'

const PROXY_EDGE = 1200
const PALETTE_EDGE = 64
/** Longest edge of the copy kept for export. A phone photo is often 4000 px, but a slide is drawn at
 * 1080 px and even a frame spanning several slides needs far less than the untouched file; keeping both
 * could cost several megabytes per photo. */
const STORED_EDGE = 2048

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

async function hashOf(blob: Blob): Promise<string> {
  if (!crypto.subtle) return ''
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** The same photo imported again is the same stored photo, not another copy of it. */
async function findDuplicate(
  file: File,
  width: number,
  height: number,
  hash: string,
): Promise<AssetRecord | undefined> {
  if (!hash) return undefined
  for (const asset of await (await db()).getAll('assets')) {
    if (asset.sourceHash) {
      if (asset.sourceHash === hash) return asset
    } else if (
      // Records from before hashing: only a same-sized, same-shaped original can be the same file.
      asset.original.size === file.size &&
      asset.width === width &&
      asset.height === height &&
      (await hashOf(asset.original)) === hash
    ) {
      return asset
    }
  }
  return undefined
}

/** JPEG for ordinary photos; formats that can be transparent stay as they are. */
function imageType(type: string): string {
  return type === 'image/jpeg' || type === 'image/png' || type === 'image/webp' ? type : 'image/png'
}

async function importPhoto(file: File): Promise<AssetRecord> {
  // createImageBitmap applies EXIF rotation, so width and height are as the user sees the photo.
  const bitmap = await createImageBitmap(file)
  try {
    const hash = await hashOf(file)
    const duplicate = await findDuplicate(file, bitmap.width, bitmap.height, hash)
    if (duplicate) return duplicate
    const small = drawScaled(bitmap, PALETTE_EDGE)
    const { data } = small.getContext('2d')!.getImageData(0, 0, small.width, small.height)
    const edge = Math.max(bitmap.width, bitmap.height)
    const asset: AssetRecord = {
      id: newId(),
      // Small enough already: keep the file itself. Larger: keep a capped copy (see STORED_EDGE).
      original:
        edge <= STORED_EDGE
          ? file
          : await canvasToBlob(drawScaled(bitmap, STORED_EDGE), imageType(file.type), 0.9),
      storedEdge: Math.min(edge, STORED_EDGE),
      sourceHash: hash || undefined,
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

/**
 * Older versions kept the untouched upload. Export never needs more than STORED_EDGE, so shrink those
 * copies once, in place, and mark them. The record's width and height stay the upload's (crop maths
 * depends on them); only the stored pixels get smaller. One at a time, and a photo this browser cannot
 * decode is simply kept as it is.
 */
export async function shrinkStoredOriginals(): Promise<void> {
  const database = await db()
  for (const asset of await database.getAll('assets')) {
    if (asset.storedEdge !== undefined && asset.storedEdge <= STORED_EDGE) continue
    try {
      const bitmap = await createImageBitmap(asset.original)
      try {
        const edge = Math.max(bitmap.width, bitmap.height)
        if (edge <= STORED_EDGE) {
          await database.put('assets', { ...asset, storedEdge: edge })
        } else {
          const copy = await canvasToBlob(
            drawScaled(bitmap, STORED_EDGE),
            imageType(asset.original.type),
            0.9,
          )
          // A fallback encoding can come out larger (a photo typed as PNG); keep the file then.
          await database.put('assets', {
            ...asset,
            original: copy.size < asset.original.size ? copy : asset.original,
            storedEdge: STORED_EDGE,
          })
        }
      } finally {
        bitmap.close()
      }
    } catch {
      // Keep the photo exactly as it is.
    }
  }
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
