import { Minus, Plus } from 'lucide-react'
import { useState } from 'react'
import { findSticker, isThin, today } from '@/core/stickers'
import type { StickerElement } from '@/core/types'
import { IconButton } from '@/ui/Button'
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
      {findSticker(element.sticker)?.numbered && (
        <NumberField
          value={element.number ?? 1}
          onStep={(number) => set({ number })}
          onType={(number) => preview({ number })}
          onSettle={settle}
        />
      )}
      {isThin(element) && (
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

interface NumberFieldProps {
  value: number
  /** A tap on a button, which is a change of its own to undo. */
  onStep: (value: number) => void
  onType: (value: number) => void
  onSettle: () => void
}

function NumberField({ value, onStep, onType, onSettle }: NumberFieldProps) {
  // Kept while typing, so the field can be empty for a moment.
  const [typed, setTyped] = useState<string | null>(null)
  return (
    <div className="flex items-center justify-between gap-4 text-sm">
      Number
      <div className="flex items-center gap-1">
        <IconButton
          icon={Minus}
          label="One less"
          disabled={value <= 0}
          onClick={() => onStep(value - 1)}
        />
        <input
          aria-label="Number"
          inputMode="numeric"
          value={typed ?? value}
          onFocus={(event) => event.target.select()}
          onChange={(event) => {
            const text = event.target.value.replace(/\D/g, '').slice(0, 3)
            setTyped(text)
            if (text) onType(Number(text))
          }}
          onBlur={() => {
            setTyped(null)
            onSettle()
          }}
          className="h-10 w-16 rounded-lg border border-line bg-transparent text-center text-base"
        />
        <IconButton
          icon={Plus}
          label="One more"
          disabled={value >= 999}
          onClick={() => onStep(value + 1)}
        />
      </div>
    </div>
  )
}
