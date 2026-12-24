import { Minus, Plus } from 'lucide-react'
import { useState } from 'react'
import {
  addStop,
  cssGradient,
  MAX_STOPS,
  removeStop,
  setStop,
  stopsOf,
  type Stop,
} from '@/core/gradients'
import type { GradientBackground } from '@/core/types'
import { Button } from '@/ui/Button'
import { Choice } from '@/ui/Choice'
import { ColorPicker } from '@/ui/ColorPicker'
import { Slider } from '@/ui/Slider'

interface GradientEditorProps {
  gradient: GradientBackground
  photoColors: string[]
  onSet: (gradient: GradientBackground) => void
  onPreview: (gradient: GradientBackground) => void
  onSettle: () => void
}

export function GradientEditor({
  gradient,
  photoColors,
  onSet,
  onPreview,
  onSettle,
}: GradientEditorProps) {
  const stops = stopsOf(gradient)
  const [chosen, setChosen] = useState(0)
  // Undo can take away the colour being changed.
  const index = Math.min(chosen, stops.length - 1)
  const stop = stops[index]!
  const change = (part: Partial<Stop>) => setStop(gradient, index, part)
  return (
    <div className="grid gap-3">
      <div
        className="h-8 rounded-lg border border-black/15"
        // Always from left to right, so that it lines up with the order of the colours below.
        style={{ background: cssGradient({ ...gradient, angle: 0, radial: false }) }}
      />
      <div className="flex flex-wrap items-center gap-2.5">
        {stops.map(({ color }, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Gradient colour ${i + 1}`}
            aria-pressed={i === index}
            onClick={() => setChosen(i)}
            style={{ background: color }}
            className="h-10 w-12 rounded-lg border border-black/15 aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-accent"
          />
        ))}
        <Button
          aria-label="Add a colour"
          disabled={stops.length >= MAX_STOPS}
          onClick={() => {
            const next = addStop(gradient, index)
            onSet(next.gradient)
            setChosen(next.index)
          }}
          className="px-3"
        >
          <Plus size={18} aria-hidden />
        </Button>
        <Button
          aria-label="Remove this colour"
          disabled={stops.length <= 2}
          onClick={() => {
            onSet(removeStop(gradient, index))
            setChosen(Math.max(index - 1, 0))
          }}
          className="px-3"
        >
          <Minus size={18} aria-hidden />
        </Button>
      </div>
      <ColorPicker
        value={stop.color}
        photoColors={photoColors}
        onPick={(color) => onSet(change({ color }))}
        onPreview={(color) => onPreview(change({ color }))}
        onSettle={onSettle}
      />
      <Slider
        label="Place"
        value={stop.at}
        min={0}
        max={100}
        onChange={(at) => onPreview(change({ at }))}
        onSettle={onSettle}
      />
      <Choice
        label="Kind of gradient"
        value={gradient.radial ? 'round' : 'straight'}
        onChange={(kind) => onSet({ ...gradient, radial: kind === 'round' })}
        options={[
          { value: 'straight', label: 'Straight' },
          { value: 'round', label: 'Round' },
        ]}
      />
      {!gradient.radial && (
        <Slider
          label="Direction"
          value={gradient.angle}
          min={0}
          max={345}
          step={15}
          format={(angle) => `${angle}°`}
          onChange={(angle) => onPreview({ ...gradient, angle })}
          onSettle={onSettle}
        />
      )}
    </div>
  )
}
