import { useEffect, useState } from 'react'
import { canBake } from '@/canvas/bake'
import { isAdjusted, NO_ADJUSTMENTS, signed } from '@/core/adjustments'
import type { Adjustments, PhotoElement } from '@/core/types'
import { useEditor } from '@/state/editor'
import { Button } from '@/ui/Button'
import { Choice } from '@/ui/Choice'
import { Slider } from '@/ui/Slider'

interface Setting {
  name: keyof Adjustments
  label: string
  /** Only goes up from 0. */
  oneWay?: boolean
}

const SETTINGS = {
  light: [
    { name: 'exposure', label: 'Exposure' },
    { name: 'brightness', label: 'Brightness' },
    { name: 'contrast', label: 'Contrast' },
    { name: 'highlights', label: 'Highlights' },
    { name: 'shadows', label: 'Shadows' },
  ],
  colour: [
    { name: 'saturation', label: 'Saturation' },
    { name: 'vibrance', label: 'Vibrance' },
    { name: 'warmth', label: 'Warmth' },
    { name: 'tint', label: 'Tint' },
  ],
  effects: [
    { name: 'fade', label: 'Fade', oneWay: true },
    { name: 'grain', label: 'Grain', oneWay: true },
    { name: 'vignette', label: 'Vignette', oneWay: true },
    { name: 'sharpen', label: 'Sharpen', oneWay: true },
    { name: 'blur', label: 'Blur', oneWay: true },
  ],
} satisfies Record<string, Setting[]>

type Tab = keyof typeof SETTINGS

export function AdjustPanel({ element }: { element: PhotoElement }) {
  const { patch, previewPatch, settle } = useEditor.getState()
  const [tab, setTab] = useState<Tab>('light')
  const { id, assetId, adjustments } = element
  if (!assetId) return <AddPhotoFirst />
  if (!canBake()) return <CannotAdjust />
  const adjusted = isAdjusted(adjustments)
  const settings: Setting[] = SETTINGS[tab]
  return (
    <div className="grid gap-2">
      <Choice
        label="Kind of adjustment"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'light', label: 'Light' },
          { value: 'colour', label: 'Colour' },
          { value: 'effects', label: 'Effects' },
        ]}
      />
      {/* As tall as the longest list, so the canvas does not shift between tabs. */}
      <div className="min-h-40">
        {settings.map(({ name, label, oneWay }) => (
          <Slider
            key={name}
            label={label}
            value={adjustments[name]}
            min={oneWay ? 0 : -100}
            max={100}
            format={oneWay ? undefined : signed}
            onChange={(value) =>
              previewPatch(id, { adjustments: { ...adjustments, [name]: value } })
            }
            onSettle={settle}
            onReset={() => patch(id, { adjustments: { ...adjustments, [name]: 0 } })}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <CompareButton disabled={!adjusted && !element.look} />
        <Button disabled={!adjusted} onClick={() => patch(id, { adjustments: NO_ADJUSTMENTS })}>
          Reset all
        </Button>
      </div>
    </div>
  )
}

export const AddPhotoFirst = () => (
  <p className="text-sm text-muted">Add a photo to this frame first.</p>
)

export const CannotAdjust = () => (
  <p className="text-sm text-muted">
    This browser cannot adjust photos. Update it, or open this app in Chrome or Safari.
  </p>
)

/** Shows the photo as it was for as long as this is held. */
function CompareButton({ disabled }: { disabled: boolean }) {
  const { setComparing } = useEditor.getState()
  const stop = () => setComparing(false)
  // The panel can close under the finger.
  useEffect(() => () => setComparing(false), [setComparing])
  const isPress = (key: string) => key === ' ' || key === 'Enter'
  return (
    <Button
      disabled={disabled}
      className="touch-none select-none"
      onPointerDown={(event) => {
        if (event.button !== 0) return
        // A finger that slides off the button still ends it when it lifts.
        event.currentTarget.setPointerCapture(event.pointerId)
        setComparing(true)
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onKeyDown={({ key }) => isPress(key) && setComparing(true)}
      onKeyUp={({ key }) => isPress(key) && stop()}
      onBlur={stop}
      // Long presses open a menu on Android.
      onContextMenu={(event) => event.preventDefault()}
    >
      Hold to see original
    </Button>
  )
}
