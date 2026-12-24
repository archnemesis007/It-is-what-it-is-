import { Palette, Pipette } from 'lucide-react'
import { useEyedropper } from '@/state/eyedropper'

const BASICS = [
  '#ffffff',
  '#e4e7e9',
  '#9aa3a8',
  '#4a5358',
  '#15181a',
  '#c8321f',
  '#f0a63c',
  '#f7e27a',
  '#6b8f7b',
  '#8fb4e8',
  '#46598a',
  '#d58f9c',
]

interface ColorPickerProps {
  value: string | undefined
  /** Colours taken from the user's photos, shown first. */
  photoColors: string[]
  /** A finished choice. */
  onPick: (color: string) => void
  /** Continuous changes from the system colour picker. */
  onPreview: (color: string) => void
  onSettle: () => void
}

export function ColorPicker({ value, photoColors, onPick, onPreview, onSettle }: ColorPickerProps) {
  const picking = useEyedropper((state) => state.receive !== null)
  const { start, stop } = useEyedropper.getState()
  const swatches = (colors: string[]) =>
    colors.map((color) => (
      <button
        key={color}
        type="button"
        aria-label={`Colour ${color}`}
        aria-pressed={color === value}
        onClick={() => onPick(color)}
        style={{ background: color }}
        className="size-9 shrink-0 rounded-full border border-black/15 aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-accent"
      />
    ))

  return (
    <div className="grid gap-3">
      {photoColors.length > 0 && (
        <div>
          <p className="mb-2 text-xs text-muted">From your photos</p>
          <div className="flex flex-wrap gap-2.5">{swatches(photoColors)}</div>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2.5">
        {swatches(BASICS)}
        <button
          type="button"
          aria-label="Pick a colour from the canvas"
          title="Pick a colour from the canvas"
          aria-pressed={picking}
          onClick={() => (picking ? stop() : start(onPick))}
          className="grid size-9 place-items-center rounded-full border border-line hover:bg-wash aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-white"
        >
          <Pipette size={16} aria-hidden />
        </button>
        <label className="relative grid size-9 place-items-center rounded-full border border-line hover:bg-wash">
          <Palette size={16} aria-hidden />
          <input
            type="color"
            aria-label="Custom colour"
            value={value ?? '#ffffff'}
            onChange={(event) => onPreview(event.target.value)}
            onBlur={onSettle}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
      </div>
    </div>
  )
}
