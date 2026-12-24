import { useState } from 'react'
import { Choice } from '@/ui/Choice'
import { ColorPicker } from '@/ui/ColorPicker'
import { useElementEdits } from './useElementEdits'
import { usePhotoColors } from './usePhotoColors'

/** Changes the one or two colours of a sticker or overlay. */
export function ColorSlots({ element }: { element: { id: string; colors: string[] } }) {
  const { set, preview, settle } = useElementEdits(element.id)
  const photoColors = usePhotoColors()
  const [slot, setSlot] = useState(0)
  const { colors } = element
  if (colors.length === 0) return null
  const withColor = (color: string) => ({
    colors: colors.map((before, i) => (i === slot ? color : before)),
  })
  return (
    <>
      {colors.length > 1 && (
        <Choice
          label="Which colour to change"
          value={slot}
          options={[
            { value: 0, label: 'Main colour' },
            { value: 1, label: 'Second colour' },
          ]}
          onChange={setSlot}
        />
      )}
      <ColorPicker
        value={colors[slot]}
        photoColors={photoColors}
        onPick={(color) => set(withColor(color))}
        onPreview={(color) => preview(withColor(color))}
        onSettle={settle}
      />
    </>
  )
}
