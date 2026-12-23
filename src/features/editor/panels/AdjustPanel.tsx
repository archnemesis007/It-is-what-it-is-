import { canBake } from '@/canvas/bake'
import { ADJUSTMENT_LIMIT, isAdjusted, NO_ADJUSTMENTS, signed } from '@/core/adjustments'
import type { Adjustments, PhotoElement } from '@/core/types'
import { useEditor } from '@/state/editor'
import { Button } from '@/ui/Button'
import { Slider } from '@/ui/Slider'

const SETTINGS: { name: keyof Adjustments; label: string }[] = [
  { name: 'exposure', label: 'Exposure' },
  { name: 'contrast', label: 'Contrast' },
  { name: 'saturation', label: 'Saturation' },
]

export function AdjustPanel({ element }: { element: PhotoElement }) {
  const { patch, previewPatch, settle } = useEditor.getState()
  const { id, assetId, adjustments } = element
  if (!assetId) return <p className="text-sm text-muted">Add a photo to this frame first.</p>
  if (!canBake()) {
    return (
      <p className="text-sm text-muted">
        This browser cannot adjust photos. Update it, or open this app in Chrome or Safari.
      </p>
    )
  }
  return (
    <div className="grid gap-2">
      {SETTINGS.map(({ name, label }) => (
        <Slider
          key={name}
          label={label}
          value={adjustments[name]}
          min={-ADJUSTMENT_LIMIT}
          max={ADJUSTMENT_LIMIT}
          format={signed}
          onChange={(value) => previewPatch(id, { adjustments: { ...adjustments, [name]: value } })}
          onSettle={settle}
        />
      ))}
      <Button
        className="justify-self-start"
        disabled={!isAdjusted(adjustments)}
        onClick={() => patch(id, { adjustments: NO_ADJUSTMENTS })}
      >
        Reset
      </Button>
    </div>
  )
}
