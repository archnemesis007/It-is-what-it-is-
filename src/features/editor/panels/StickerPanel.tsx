import { useState } from 'react'
import { findSticker, isTape, today } from '@/core/stickers'
import type { StickerElement } from '@/core/types'
import { Choice } from '@/ui/Choice'
import { ColorPicker } from '@/ui/ColorPicker'
import { Slider } from '@/ui/Slider'
import { useElementEdits } from './useElementEdits'
import { usePhotoColors } from './usePhotoColors'

export function StickerPanel({ element }: { element: StickerElement }) {
  const { set, preview, settle } = useElementEdits(element.id)
  const photoColors = usePhotoColors()
  const [part, setPart] = useState(0)
  const { colors } = element
  const withColor = (color: string) => ({
    colors: colors.map((before, i) => (i === part ? color : before)),
  })
  return (
    <div className="grid gap-4">
      {findSticker(element.sticker)?.dated && (
        <label className="flex items-center justify-between gap-4 text-sm">
          Date
          <input
            type="date"
            min="1900-01-01"
            max="2099-12-31"
            value={element.date ?? today()}
            // An emptied field gives "", and there is no such thing as a date sticker without one.
            onChange={(event) =>
              event.target.validity.valid &&
              event.target.value &&
              preview({ date: event.target.value })
            }
            onBlur={settle}
            className="h-10 rounded-lg border border-line bg-transparent px-3 text-base"
          />
        </label>
      )}
      {isTape(element) && (
        <Slider
          label="Thickness"
          value={element.height}
          min={12}
          max={120}
          onChange={(height) => preview({ height })}
          onSettle={settle}
        />
      )}
      {colors.length > 1 && (
        <Choice
          label="Which colour to change"
          value={part}
          options={[
            { value: 0, label: 'Main colour' },
            { value: 1, label: 'Second colour' },
          ]}
          onChange={setPart}
        />
      )}
      <ColorPicker
        value={colors[part]}
        photoColors={photoColors}
        onPick={(color) => set(withColor(color))}
        onPreview={(color) => preview(withColor(color))}
        onSettle={settle}
      />
    </div>
  )
}
