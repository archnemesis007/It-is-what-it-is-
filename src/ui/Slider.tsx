import { RotateCcw } from 'lucide-react'

interface SliderProps {
  label: string
  value: number
  min: number
  max: number
  step?: number
  format?: (value: number) => string
  /** Fires continuously while dragging. */
  onChange: (value: number) => void
  /** Fires once when the gesture ends. This is what makes a drag a single undo step. */
  onSettle: () => void
  /** Turns the value into a button that puts it back to 0. */
  onReset?: () => void
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  format = (shown) => String(Math.round(shown)),
  onChange,
  onSettle,
  onReset,
}: SliderProps) {
  return (
    <div
      className={`grid items-center gap-3 text-sm ${onReset ? 'grid-cols-[5.5rem_1fr_4.25rem]' : 'grid-cols-[7rem_1fr_3rem]'}`}
    >
      <label className="contents">
        <span>{label}</span>
        <input
          type="range"
          className="h-8 w-full"
          {...{ min, max, step, value }}
          onChange={(event) => onChange(event.target.valueAsNumber)}
          onPointerUp={onSettle}
          onKeyUp={onSettle}
          onBlur={onSettle}
        />
      </label>
      {onReset ? (
        <button
          type="button"
          aria-label={`Reset ${label}`}
          title={`Reset ${label}`}
          disabled={value === 0}
          onClick={onReset}
          className="flex h-8 items-center justify-end gap-1 rounded-lg px-1.5 text-muted tabular-nums enabled:hover:bg-wash enabled:hover:text-ink"
        >
          {value !== 0 && (
            <RotateCcw className="shrink-0" size={14} strokeWidth={1.75} aria-hidden />
          )}
          {format(value)}
        </button>
      ) : (
        <output className="text-right text-muted tabular-nums">{format(value)}</output>
      )}
    </div>
  )
}
