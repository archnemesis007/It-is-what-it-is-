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
}: SliderProps) {
  return (
    <label className="grid grid-cols-[7rem_1fr_3rem] items-center gap-3 text-sm">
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
      <output className="text-right text-muted tabular-nums">{format(value)}</output>
    </label>
  )
}
