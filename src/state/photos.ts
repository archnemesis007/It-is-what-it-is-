import { create } from 'zustand'
import type { Photo, PhotoMap } from '@/canvas/photo'
import { getAsset } from '@/storage/assets'

interface PhotosState {
  /** Editing proxies, by asset id. Export loads originals itself. */
  photos: PhotoMap
  palettes: ReadonlyMap<string, string[]>
  /** Loads any proxies not yet in memory. */
  ensure: (assetIds: string[]) => Promise<void>
}

export const usePhotos = create<PhotosState>((set, get) => ({
  photos: new Map(),
  palettes: new Map(),
  ensure: async (assetIds) => {
    const missing = assetIds.filter((id) => !get().photos.has(id))
    if (missing.length === 0) return
    const photos = new Map<string, Photo>()
    const palettes = new Map<string, string[]>()
    for (const id of missing) {
      const asset = await getAsset(id)
      if (!asset) continue
      const image = await createImageBitmap(asset.proxy, {
        // What bake() expects. Browsers differ in what they do by default.
        premultiplyAlpha: 'premultiply',
      })
      photos.set(id, { image, width: asset.width, height: asset.height })
      palettes.set(id, asset.palette)
    }
    set((state) => ({
      photos: new Map([...state.photos, ...photos]),
      palettes: new Map([...state.palettes, ...palettes]),
    }))
  },
}))
