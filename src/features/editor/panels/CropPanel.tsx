import { DEFAULT_CROP, MAX_STRAIGHTEN } from '@/core/crop'
import { windowOf, withRatio } from '@/core/frames'
import type { PhotoElement } from '@/core/types'
import { useEditor } from '@/state/editor'
import { usePhotos } from '@/state/photos'
import { Button } from '@/ui/Button'
import { Slider } from '@/ui/Slider'

const RATIOS = [
  { label: '1:1', ratio: 1 },
  { label: '4:5', ratio: 4 / 5 },
  { label: '3:4', ratio: 3 / 4 },
  { label: '9:16', ratio: 9 / 16 },
  { label: '3:2', ratio: 3 / 2 },
  { label: '16:9', ratio: 16 / 9 },
]

const CHIP =
  'min-h-10 shrink-0 rounded-lg border border-line px-3 text-sm whitespace-nowrap hover:bg-wash aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-white'

/** Straightening, fit or fill, and fixed shapes. Dragging and zooming happen on the canvas. */
export function CropPanel({ element }: { element: PhotoElement }) {
  const { patch, previewPatch, settle } = useEditor.getState()
  const photo = usePhotos((state) => (element.assetId ? state.photos.get(element.assetId) : null))
  const { id, crop } = element
  const window = windowOf(element)
  const shape = window.width / window.height
  const ratios = photo
    ? [{ label: 'Original', ratio: photo.width / photo.height }, ...RATIOS]
    : RATIOS
  const untouched = Object.entries(DEFAULT_CROP).every(
    ([key, value]) => crop[key as keyof typeof crop] === value,
  )
  return (
    <section
      aria-label="Crop"
      className="mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)] gap-2 px-4 pt-2"
    >
      <Slider
        label="Straighten"
        value={crop.angle}
        min={-MAX_STRAIGHTEN}
        max={MAX_STRAIGHTEN}
        step={0.5}
        format={(angle) => `${angle < 0 ? '−' : ''}${Math.abs(angle)}°`}
        onChange={(angle) => previewPatch(id, { crop: { ...crop, angle } })}
        onSettle={settle}
        onReset={() => patch(id, { crop: { ...crop, angle: 0 } })}
      />
      <div
        role="group"
        aria-label="Shape"
        className="flex gap-2 overflow-x-auto overscroll-contain"
      >
        {ratios.map(({ label, ratio }) => (
          <button
            key={label}
            type="button"
            aria-pressed={Math.abs(shape / ratio - 1) < 0.005}
            onClick={() => patch(id, withRatio(element, ratio))}
            className={CHIP}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {[
          { fit: false, label: 'Fill frame' },
          { fit: true, label: 'Fit whole photo' },
        ].map(({ fit, label }) => (
          <button
            key={label}
            type="button"
            aria-pressed={crop.fit === fit}
            onClick={() =>
              crop.fit !== fit && patch(id, { crop: { ...DEFAULT_CROP, angle: crop.angle, fit } })
            }
            className={CHIP}
          >
            {label}
          </button>
        ))}
        <Button disabled={untouched} onClick={() => patch(id, { crop: DEFAULT_CROP })}>
          Reset
        </Button>
      </div>
    </section>
  )
}
