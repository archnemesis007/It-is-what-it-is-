import { Frame } from 'lucide-react'
import { hasCorners } from '@/core/frames'
import { toFrame } from '@/core/elements'
import { isLine, LINES, SHAPES, withShape } from '@/core/shapes'
import type { ShapeElement } from '@/core/types'
import { useEditor } from '@/state/editor'
import { Button } from '@/ui/Button'
import { Choice } from '@/ui/Choice'
import { ColorPicker } from '@/ui/ColorPicker'
import { Slider } from '@/ui/Slider'
import { Switch } from '@/ui/Switch'
import { ShapeStrip } from './ShapeStrip'
import { useElementEdits } from './useElementEdits'
import { usePhotoColors } from './usePhotoColors'

const ALL = [...SHAPES, ...LINES]

export function ShapePanel({ element }: { element: ShapeElement }) {
  const { set, preview, settle } = useElementEdits(element.id)
  const { apply } = useEditor.getState()
  const photoColors = usePhotoColors()
  const { shape, fill, border } = element
  const line = isLine(shape)
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <ShapeStrip
        label="Shape"
        shapes={ALL}
        value={shape}
        onChange={(next) => set(withShape(element, next))}
      />
      {!line && (
        <Button
          className="justify-self-start"
          onClick={() =>
            apply((doc) => ({
              ...doc,
              elements: doc.elements.map((other) =>
                other.id === element.id && other.type === 'shape'
                  ? (toFrame(other) ?? other)
                  : other,
              ),
            }))
          }
        >
          <Frame size={18} aria-hidden /> Turn into a photo frame
        </Button>
      )}
      {!line && shape !== 'half' && hasCorners(shape) && (
        <Slider
          label="Corners"
          value={element.cornerRadius}
          min={0}
          max={Math.round(Math.min(element.width, element.height) / 2)}
          onChange={(cornerRadius) => preview({ cornerRadius })}
          onSettle={settle}
        />
      )}
      {line && (
        <Slider
          label={shape === 'line-wave' || shape === 'line-arrow' ? 'Size' : 'Thickness'}
          value={element.height}
          min={1}
          max={60}
          onChange={(height) => preview({ height })}
          onSettle={settle}
        />
      )}
      {!line && (
        <Switch
          label="Fill"
          checked={fill !== null}
          onChange={(on) =>
            set(
              on
                ? { fill: border.color }
                : // Without either there would be nothing to see.
                  {
                    fill: null,
                    border: border.width > 0 ? border : { ...border, width: 3, color: fill! },
                  },
            )
          }
        />
      )}
      {fill !== null && (
        <ColorPicker
          value={fill}
          photoColors={photoColors}
          onPick={(color) => set({ fill: color })}
          onPreview={(color) => preview({ fill: color })}
          onSettle={settle}
        />
      )}
      {!line && (
        <section aria-label="Border" className="grid gap-4">
          <Slider
            label="Border"
            value={border.width}
            min={fill === null ? 1 : 0}
            max={40}
            onChange={(width) => preview({ border: { ...border, width } })}
            onSettle={settle}
          />
          {border.width > 0 && (
            <>
              <Choice
                label="Border style"
                value={border.style}
                onChange={(style) => set({ border: { ...border, style } })}
                options={[
                  { value: 'solid', label: 'Solid' },
                  { value: 'dashed', label: 'Dashed' },
                  { value: 'double', label: 'Double' },
                ]}
              />
              <ColorPicker
                value={border.color}
                photoColors={photoColors}
                onPick={(color) => set({ border: { ...border, color } })}
                onPreview={(color) => preview({ border: { ...border, color } })}
                onSettle={settle}
              />
            </>
          )}
        </section>
      )}
    </div>
  )
}
