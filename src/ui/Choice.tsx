interface ChoiceProps<T extends string | number> {
  label: string
  /** Something not in the options leaves them all off. */
  value: T | (string & {})
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  /** Scrolls sideways instead of taking up more lines. */
  oneLine?: boolean
}

/** A row of mutually exclusive options. */
export function Choice<T extends string | number>({
  label,
  value,
  options,
  onChange,
  oneLine,
}: ChoiceProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`flex gap-2 ${oneLine ? 'overflow-x-auto overscroll-x-contain' : 'flex-wrap'}`}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="min-h-10 shrink-0 rounded-lg border border-line px-3 text-sm hover:bg-wash aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-white"
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
