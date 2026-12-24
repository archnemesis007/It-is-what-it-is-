import { useEffect, useRef, useState } from 'react'
import { paintOverlay } from '@/canvas/overlayArt'
import type { Photo } from '@/canvas/photo'
import { cropWindow, DEFAULT_CROP } from '@/core/crop'
import { assetIdsIn } from '@/core/elements'
import { createOverlay } from '@/core/factory'
import { covering, OVERLAY_CATEGORIES, OVERLAYS, type OverlayCategory } from '@/core/overlays'
import type { OverlayId } from '@/core/types'
import { useDoc, useEditor } from '@/state/editor'
import { usePhotos } from '@/state/photos'
import { Choice } from '@/ui/Choice'
import { Dialog } from '@/ui/Dialog'
import { visibleSlide } from './addPhotos'

interface OverlayLibraryProps {
  onClose: () => void
  /** Called once the chosen overlay is on the canvas and selected. */
  onAdded: () => void
}

const IDS = Object.keys(OVERLAYS) as OverlayId[]

export function OverlayLibrary({ onClose, onAdded }: OverlayLibraryProps) {
  const [category, setCategory] = useState<OverlayCategory>('Light')
  const doc = useDoc()
  // Shown on one of their own photos, which says more than any sample would.
  const photo = usePhotos(({ photos }) => {
    const id = assetIdsIn(doc).find((asset) => photos.has(asset))
    return id ? photos.get(id) : undefined
  })
  const choose = (overlay: OverlayId) => {
    const { history, add } = useEditor.getState()
    const { mode } = history.present
    // A profile grid is one picture, so there it covers all of it.
    const place = covering(history.present, mode === 'grid' ? null : visibleSlide())
    add(createOverlay({ overlay, ...place }))
    onAdded()
  }
  return (
    <Dialog title="Overlays" onClose={onClose} className="max-w-2xl">
      <Choice
        label="Kind of overlay"
        value={category}
        options={OVERLAY_CATEGORIES.map((name) => ({ value: name, label: name }))}
        onChange={setCategory}
      />
      <div className="mt-4 h-[52dvh] overflow-y-auto overscroll-contain">
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {IDS.filter((id) => OVERLAYS[id].category === category).map((id) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => choose(id)}
                className="grid w-full justify-items-center gap-1.5 rounded-lg p-1.5 text-center text-xs hover:bg-wash"
              >
                <OverlayPicture id={id} photo={photo} />
                {OVERLAYS[id].name}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Dialog>
  )
}

/** The size it is worked out at, then shown smaller: about a slide, so the picture is a fair one. */
const SAMPLE = { width: 270, height: 338 }
const DENSITY = 0.9

function OverlayPicture({ id, photo }: { id: OverlayId; photo: Photo | undefined }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    // One at a time, as some take a moment to work out the first time.
    const timer = setTimeout(() => {
      const context = canvas.current?.getContext('2d')
      if (!context) return
      const { width, height } = SAMPLE
      context.setTransform(DENSITY, 0, 0, DENSITY, 0, 0)
      if (photo) {
        const { source, place } = cropWindow(DEFAULT_CROP, photo, SAMPLE)
        const ratio = photo.image.width / photo.width
        context.drawImage(
          photo.image,
          ...([source.x, source.y, source.width, source.height].map((n) => n * ratio) as Four),
          ...([place.x + width / 2, place.y + height / 2, place.width, place.height] as Four),
        )
      } else {
        const sky = context.createLinearGradient(0, 0, width * 0.4, height)
        for (const [i, color] of ['#8d9fae', '#b79f8e', '#4f5a63'].entries()) {
          sky.addColorStop(i / 2, color)
        }
        context.fillStyle = sky
        context.fillRect(0, 0, width, height)
      }
      const { blend, opacity, colors } = OVERLAYS[id]
      const layer = document.createElement('canvas')
      layer.width = canvas.current!.width
      layer.height = canvas.current!.height
      const inner = layer.getContext('2d')!
      inner.scale(DENSITY, DENSITY)
      paintOverlay(inner, { ...SAMPLE, overlay: id, colors })
      context.setTransform(1, 0, 0, 1, 0, 0)
      context.globalAlpha = opacity
      context.globalCompositeOperation = blend === 'normal' ? 'source-over' : blend
      context.drawImage(layer, 0, 0)
      context.globalAlpha = 1
      context.globalCompositeOperation = 'source-over'
    })
    return () => clearTimeout(timer)
  }, [id, photo])
  return (
    <canvas
      ref={canvas}
      width={SAMPLE.width * DENSITY}
      height={SAMPLE.height * DENSITY}
      className="aspect-4/5 w-full rounded-lg bg-wash"
      aria-hidden
    />
  )
}

type Four = [number, number, number, number]
