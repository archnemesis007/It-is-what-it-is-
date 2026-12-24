interface ChoiceProps<T extends string | number> {
  label: string
  /** Something not in the options leaves them all off. */
  value: T | (string & {})
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}

/** A row of mutually exclusive options. */
export function Choice<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: ChoiceProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="min-h-10 rounded-lg border border-line px-3 text-sm hover:bg-wash aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-white"
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
