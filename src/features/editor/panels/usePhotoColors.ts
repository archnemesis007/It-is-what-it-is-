import { useMemo } from 'react'
import { assetIdsIn } from '@/core/elements'
import { useDoc } from '@/state/editor'
import { usePhotos } from '@/state/photos'

const LIMIT = 12

/** Dominant colours of the photos in this project: each photo's strongest first, then the rest. */
export function usePhotoColors(): string[] {
  const doc = useDoc()
  const palettes = usePhotos((state) => state.palettes)
  return useMemo(() => {
    const lists = assetIdsIn(doc).flatMap((id) => palettes.get(id) ?? [])
    return [...new Set(lists)].slice(0, LIMIT)
  }, [doc, palettes])
}
