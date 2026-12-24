import { covering } from '@/core/overlays'
import type { OverlayElement } from '@/core/types'
import { useDoc, useEditor } from '@/state/editor'
import { Button } from '@/ui/Button'
import { Slider } from '@/ui/Slider'
import { visibleSlide } from '../addPhotos'
import { ColorSlots } from './ColorSlots'
import { useElementEdits } from './useElementEdits'

export function OverlayPanel({ element }: { element: OverlayElement }) {
  const { set, preview, settle } = useElementEdits(element.id)
  const doc = useDoc()
  const cover = (slide: number | null) => {
    set(covering(useEditor.getState().history.present, slide))
  }
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2">
        {doc.mode === 'carousel' && doc.slides.length > 1 && (
          <Button onClick={() => cover(visibleSlide())}>Cover this slide</Button>
        )}
        <Button onClick={() => cover(null)}>
          {doc.mode === 'carousel' && doc.slides.length > 1 ? 'Cover all slides' : 'Cover it all'}
        </Button>
      </div>
      <Slider
        label="Strength"
        value={element.opacity * 100}
        min={0}
        max={100}
        format={(value) => `${Math.round(value)}%`}
        onChange={(value) => preview({ opacity: value / 100 })}
        onSettle={settle}
      />
      <ColorSlots element={element} />
      {element.blend === 'screen' && (
        <p className="text-sm text-muted">
          This adds light, so it shows on photos and colours but not on white.
        </p>
      )}
      <p className="text-sm text-muted">
        Tap a photo or text to work on it: taps go through this. To pick this again, tap an empty
        spot, or use Layers.
      </p>
    </div>
  )
}
