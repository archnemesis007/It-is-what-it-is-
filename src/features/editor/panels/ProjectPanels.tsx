import { useState } from 'react'
import type { Background, Doc } from '@/core/types'
import { changeRatio } from '@/core/slides'
import { useDoc, useEditor } from '@/state/editor'
import { Button } from '@/ui/Button'
import { Choice } from '@/ui/Choice'
import { ColorPicker } from '@/ui/ColorPicker'
import { RATIO_OPTIONS } from '../../ratios'
import { usePhotoColors } from './usePhotoColors'
import { useVisibleSlide } from './useVisibleSlide'

const GRADIENTS: Background[] = [
  { type: 'gradient', stops: ['#f6c9a8', '#e58a8a', '#7c6aa8'], angle: 0 },
  { type: 'gradient', stops: ['#cfe3f5', '#7fa6d9'], angle: 90 },
  { type: 'gradient', stops: ['#e9efe2', '#8fae9b', '#365a55'], angle: 0 },
  { type: 'gradient', stops: ['#2a2d31', '#0c0d0e'], angle: 90 },
]

const cssOf = (background: Background) =>
  background.type === 'solid'
    ? background.color
    : `linear-gradient(${background.angle + 90}deg, ${background.stops.join(', ')})`

export function BackgroundPanel() {
  const doc = useDoc()
  const current = useVisibleSlide()
  const [scope, setScope] = useState<'all' | 'slide'>('all')
  const photoColors = usePhotoColors()
  const { apply, previewEdit, settle } = useEditor.getState()

  const withBackground = (background: Background) => (target: Doc) =>
    scope === 'all'
      ? { ...target, background }
      : {
          ...target,
          slides: target.slides.map((slide, i) =>
            i === current ? { ...slide, background } : slide,
          ),
        }
  const override = doc.slides[current]?.background
  const shown = scope === 'slide' && override ? override : doc.background

  return (
    <div className="grid gap-4">
      {doc.mode === 'carousel' && (
        <div className="flex flex-wrap items-center gap-2">
          <Choice
            label="Apply to"
            value={scope}
            onChange={setScope}
            options={[
              { value: 'all', label: 'All slides' },
              { value: 'slide', label: `Slide ${current + 1} only` },
            ]}
          />
          {scope === 'slide' && override && (
            <Button
              onClick={() =>
                apply((target) => ({
                  ...target,
                  slides: target.slides.map((slide, i) =>
                    i === current ? { id: slide.id } : slide,
                  ),
                }))
              }
            >
              Match the rest
            </Button>
          )}
        </div>
      )}
      <ColorPicker
        value={shown.type === 'solid' ? shown.color : undefined}
        photoColors={photoColors}
        onPick={(color) => apply(withBackground({ type: 'solid', color }))}
        onPreview={(color) => previewEdit(withBackground({ type: 'solid', color }))}
        onSettle={settle}
      />
      <div className="flex gap-2.5">
        {GRADIENTS.map((gradient, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Gradient ${i + 1}`}
            onClick={() => apply(withBackground(gradient))}
            style={{ background: cssOf(gradient) }}
            className="h-10 w-16 rounded-lg border border-black/15"
          />
        ))}
      </div>
    </div>
  )
}

export function RatioPanel() {
  const { ratio } = useDoc()
  const { apply } = useEditor.getState()
  return (
    <Choice
      label="Slide shape"
      value={ratio}
      onChange={(next) => apply((doc) => changeRatio(doc, next))}
      options={RATIO_OPTIONS}
    />
  )
}
