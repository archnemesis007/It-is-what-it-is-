import { Plus, Star, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { FONT_GROUPS, FONTS } from '@/data/fonts'
import { useFonts } from '@/state/fonts'
import { FontError, readyFont } from '@/storage/fonts'
import { Button, IconButton } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'

const FILTERS = ['All', 'Favourites', 'Recent', 'Yours', ...FONT_GROUPS] as const
type Filter = (typeof FILTERS)[number]

const EMPTY: Partial<Record<Filter, string>> = {
  Favourites: 'None yet. Tap a star to keep a font here.',
  Recent: 'Fonts you choose appear here.',
  Yours: 'None yet. Add a font file you have the right to use.',
}

interface FontLibraryProps {
  value: string
  /** Shown in each font, which says more than its name would. */
  sample: string
  onClose: () => void
  onPick: (family: string) => void
}

export function FontLibrary({ value, sample, onClose, onPick }: FontLibraryProps) {
  const { added, favourites, recent, add, remove, toggleFavourite, noteUsed } = useFonts()
  const [filter, setFilter] = useState<Filter>('All')
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    // Added fonts are only loaded when something needs them. The page redraws by itself.
    for (const { family } of added) void readyFont(family)
  }, [added])

  const all = [...added.map((font) => ({ ...font, group: 'Yours' as const })), ...FONTS]
  const named = (families: string[]) =>
    families.flatMap((family) => all.find((font) => font.family === family) ?? [])
  const shown =
    filter === 'All'
      ? all
      : filter === 'Favourites'
        ? named(favourites)
        : filter === 'Recent'
          ? named(recent)
          : all.filter(({ group }) => group === filter)

  const pick = (family: string) => {
    noteUsed(family)
    onPick(family)
  }
  const attempt = (action: Promise<unknown>) => {
    setError('')
    action.catch((problem: unknown) =>
      setError(
        problem instanceof FontError
          ? problem.message
          : 'That didn’t work. Free up some storage and try again.',
      ),
    )
  }
  const line = sample.trim().split('\n')[0]!.slice(0, 40)

  return (
    <Dialog title="Fonts" onClose={onClose} className="max-w-lg">
      <div
        role="group"
        aria-label="Kind of font"
        className="mb-3 flex gap-2 overflow-x-auto overscroll-contain pb-1"
      >
        {FILTERS.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={name === filter}
            onClick={() => setFilter(name)}
            className="min-h-10 shrink-0 rounded-lg border border-line px-3 text-sm hover:bg-wash aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-white"
          >
            {name}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="mb-3 text-sm text-danger">
          {error}
        </p>
      )}
      {/* A fixed height, so the window does not jump about between groups. */}
      <ul className="h-[48dvh] overflow-y-auto overscroll-contain border-y border-line">
        {shown.length === 0 && <li className="py-6 text-sm text-muted">{EMPTY[filter]}</li>}
        {shown.map(({ family, name, group }) => (
          <li key={family} className="flex items-center border-b border-line last:border-b-0">
            <button
              type="button"
              aria-label={name}
              aria-pressed={family === value}
              onClick={() => pick(family)}
              className="min-w-0 flex-1 px-1 py-2 text-left hover:bg-wash aria-pressed:text-accent"
            >
              <span
                className="block truncate text-2xl leading-snug"
                style={{ fontFamily: `"${family}"` }}
              >
                {line || name}
              </span>
              <span className="block truncate text-xs text-muted">{name}</span>
            </button>
            {group === 'Yours' && (
              <IconButton
                icon={Trash2}
                label={`Remove ${name}`}
                onClick={() =>
                  // The draft on screen may not be saved yet.
                  family === value
                    ? setError('This text uses this font. Choose another one first.')
                    : attempt(remove(family))
                }
              />
            )}
            <IconButton
              icon={Star}
              label={`Favourite ${name}`}
              aria-pressed={favourites.includes(family)}
              onClick={() => toggleFavourite(family)}
              className="text-muted aria-pressed:text-accent aria-pressed:[&_svg]:fill-current"
            />
          </li>
        ))}
      </ul>
      <Button className="mt-4" onClick={() => input.current?.click()}>
        <Plus size={18} aria-hidden /> Add a font file
      </Button>
      {/* No `accept`: many phones do not know font files and would not let them be chosen. */}
      <input
        ref={input}
        type="file"
        hidden
        data-testid="font-input"
        onChange={(event) => {
          const [file] = event.target.files ?? []
          event.target.value = ''
          if (file) attempt(add(file).then(pick))
        }}
      />
    </Dialog>
  )
}
