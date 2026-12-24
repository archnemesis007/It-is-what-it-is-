import { useState } from 'react'
import { DEFAULT_SHADOW } from '@/core/shadow'
import type { Element, Shadow } from '@/core/types'
import { ColorPicker } from '@/ui/ColorPicker'
import { Slider } from '@/ui/Slider'
import { Switch } from '@/ui/Switch'
import { useElementEdits } from './useElementEdits'
import { usePhotoColors } from './usePhotoColors'

const ARROWS = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗']
const direction = (angle: number) => `${ARROWS[Math.round(angle / 45) % 8]} ${Math.round(angle)}°`

const percent = (value: number) => `${Math.round(value)}%`

export function ShadowPanel({ element }: { element: Element }) {
  const { set, preview, settle } = useElementEdits(element.id)
  const photoColors = usePhotoColors()
  const { shadow } = element
  // Turning it off and on again brings back the same shadow.
  const [last, setLast] = useState(shadow ?? DEFAULT_SHADOW)
  const slider = (
    label: string,
    value: number,
    max: number,
    change: (value: number) => Partial<Shadow>,
    format?: (value: number) => string,
  ) =>
    shadow && (
      <Slider
        {...{ label, value, max, format }}
        min={0}
        onChange={(next) => preview({ shadow: { ...shadow, ...change(next) } })}
        onSettle={settle}
      />
    )
  return (
    <div className="grid gap-2">
      <Switch
        label="Shadow"
        checked={!!shadow}
        onChange={(on) => {
          if (shadow) setLast(shadow)
          set({ shadow: on ? last : undefined })
        }}
      />
      {shadow && (
        <>
          {slider('Strength', shadow.opacity * 100, 100, (v) => ({ opacity: v / 100 }), percent)}
          {slider('Softness', shadow.blur, 60, (blur) => ({ blur }))}
          {slider('Distance', shadow.distance, 60, (distance) => ({ distance }))}
          {slider('Direction', shadow.angle, 360, (angle) => ({ angle: angle % 360 }), direction)}
          <ColorPicker
            value={shadow.color}
            photoColors={photoColors}
            onPick={(color) => set({ shadow: { ...shadow, color } })}
            onPreview={(color) => preview({ shadow: { ...shadow, color } })}
            onSettle={settle}
          />
        </>
      )}
    </div>
  )
}
