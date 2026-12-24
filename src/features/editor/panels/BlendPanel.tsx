import type { BlendMode, OverlayElement, PhotoElement } from '@/core/types'
import { Choice } from '@/ui/Choice'
import { Slider } from '@/ui/Slider'
import { useElementEdits } from './useElementEdits'

const MODES: { value: BlendMode; label: string; hint: string }[] = [
  { value: 'normal', label: 'Normal', hint: 'Covers what is behind it.' },
  {
    value: 'multiply',
    label: 'Multiply',
    hint: 'Darkens what is behind. White parts disappear.',
  },
  { value: 'screen', label: 'Screen', hint: 'Lightens what is behind. Black parts disappear.' },
  {
    value: 'overlay',
    label: 'Overlay',
    hint: 'Mixes with what is behind, with more contrast. Little shows on pure white or black.',
  },
  {
    value: 'soft-light',
    label: 'Soft light',
    hint: 'A gentler Overlay. Little shows on pure white or black.',
  },
  {
    value: 'darken',
    label: 'Darken',
    hint: 'Keeps whichever is darker, this or what is behind it.',
  },
  {
    value: 'lighten',
    label: 'Lighten',
    hint: 'Keeps whichever is lighter, this or what is behind it.',
  },
]

export function BlendPanel({ element }: { element: PhotoElement | OverlayElement }) {
  const { set, preview, settle } = useElementEdits(element.id)
  return (
    <div className="grid gap-3">
      <Choice
        label="Blend mode"
        value={element.blend}
        options={MODES}
        onChange={(blend) => set({ blend })}
      />
      <p className="text-sm text-muted">
        {MODES.find(({ value }) => value === element.blend)!.hint}
      </p>
      <Slider
        label="Opacity"
        value={element.opacity * 100}
        min={0}
        max={100}
        format={(value) => `${Math.round(value)}%`}
        onChange={(value) => preview({ opacity: value / 100 })}
        onSettle={settle}
      />
    </div>
  )
}
