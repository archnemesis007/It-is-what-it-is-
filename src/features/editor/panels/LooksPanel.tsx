import { useEffect, useRef, useState } from 'react'
import { canBake } from '@/canvas/bake'
import type { Photo } from '@/canvas/photo'
import { isLookOnAll, restylePhotos, styleOf } from '@/core/looks'
import type { LookName, PhotoElement } from '@/core/types'
import { renderElement } from '@/export/renderSlice'
import { useDoc, useEditor } from '@/state/editor'
import { usePhotos } from '@/state/photos'
import { drawScaled } from '@/storage/assets'
import { Button } from '@/ui/Button'
import { Slider } from '@/ui/Slider'
import { AddPhotoFirst, CannotAdjust } from './AdjustPanel'

const CHOICES: { name: LookName | null; label: string }[] = [
  { name: null, label: 'None' },
  { name: 'clean', label: 'Clean' },
  { name: 'film', label: 'Film' },
  { name: 'disposable', label: 'Disposable' },
  { name: 'golden', label: 'Golden' },
  { name: 'mono', label: 'B&W' },
  { name: 'moody', label: 'Moody' },
  { name: 'faded', label: 'Faded' },
]

const THUMBNAIL = 72

export function LooksPanel({ element }: { element: PhotoElement }) {
  const doc = useDoc()
  const photo = usePhotos((state) => (element.assetId ? state.photos.get(element.assetId) : null))
  const copiedStyle = useEditor((state) => state.copiedStyle)
  const { apply, previewPatch, settle, copyStyle } = useEditor.getState()
  const { id, look } = element
  if (!photo) return <AddPhotoFirst />
  if (!canBake()) return <CannotAdjust />
  const onAll = isLookOnAll(doc, look)
  const copied = copiedStyle?.look === look && copiedStyle.adjustments === element.adjustments
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
      <Strip key={id} element={element} photo={photo} />
      <div className="min-h-8">
        {look ? (
          <Slider
            label="Intensity"
            value={look.intensity}
            min={0}
            max={100}
            onChange={(intensity) => previewPatch(id, { look: { ...look, intensity } })}
            onSettle={settle}
          />
        ) : (
          <p className="text-sm leading-8 text-muted">Choose a look, then set how strong it is.</p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button disabled={onAll} onClick={() => apply((target) => restylePhotos(target, { look }))}>
          {look ? 'Apply to all photos' : 'Remove from all photos'}
        </Button>
        <Button onClick={() => copyStyle(styleOf(element))}>
          {copied ? 'Style copied' : 'Copy style'}
        </Button>
        <Button
          disabled={!copiedStyle || copied}
          onClick={() => copiedStyle && apply((target) => restylePhotos(target, copiedStyle, [id]))}
        >
          Paste style
        </Button>
      </div>
    </div>
  )
}

/** The photo itself in every look, so nobody has to guess what a name means. */
function Strip({ element, photo }: { element: PhotoElement; photo: Photo }) {
  const { patch } = useEditor.getState()
  const { id, look, assetId, adjustments, crop, width, height } = element
  const [urls, setUrls] = useState<string[]>([])
  const list = useRef<HTMLUListElement>(null)

  useEffect(() => {
    // Waits for a slider or a crop to come to rest.
    const timer = setTimeout(() => {
      // Styling a tiny copy eight times is quick. Styling the full proxy eight times is not.
      const small = { ...photo, image: drawScaled(photo.image, THUMBNAIL * 4) }
      const { history } = useEditor.getState()
      const current = history.present.elements.find((other) => other.id === id)
      if (current?.type !== 'photo' || !assetId) return
      const plain = {
        ...current,
        ...{ width: 100, height: 100, mask: 'rect' as const, cornerRadius: 0 },
        border: { ...current.border, width: 0 },
      }
      setUrls(
        CHOICES.map(({ name }) =>
          renderElement(
            { ...plain, look: name && { name, intensity: 100 } },
            new Map([[assetId, small]]),
            THUMBNAIL * 2,
          ).toDataURL(),
        ),
      )
    }, 60)
    return () => clearTimeout(timer)
  }, [id, assetId, photo, adjustments, crop, width, height])

  const chosen = CHOICES.findIndex(({ name }) => name === (look?.name ?? null))
  useEffect(() => {
    list.current?.children[chosen]?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [chosen])

  return (
    <ul ref={list} aria-label="Looks" className="flex gap-2 overflow-x-auto overscroll-contain p-1">
      {CHOICES.map(({ name, label }, index) => (
        <li key={label} className="shrink-0">
          <button
            type="button"
            aria-pressed={index === chosen}
            onClick={() => {
              if (index === chosen) return
              patch(id, { look: name && { name, intensity: 100 } })
            }}
            className="group grid justify-items-center gap-1 text-xs aria-pressed:font-semibold aria-pressed:text-accent"
          >
            <span
              className="block overflow-hidden rounded-lg bg-wash group-aria-pressed:outline-3 group-aria-pressed:outline-accent"
              style={{ width: THUMBNAIL, height: THUMBNAIL }}
            >
              {urls[index] && <img src={urls[index]} alt="" className="block size-full" />}
            </span>
            {label}
          </button>
        </li>
      ))}
    </ul>
  )
}
